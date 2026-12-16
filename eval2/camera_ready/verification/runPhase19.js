'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const freeze = require('../protocol-freeze-v1.json');
const pacing = require('../groq-pacing-amendment-v2.json');
const continuation = require('../phase19-provider-quota-amendment.json');
const { runBatch, executeWithGroq } = require('../run');

const root = path.resolve(__dirname, '../../..');
const results = path.join(__dirname, '../results');
const model = 'openai/gpt-oss-20b';
const conditions = { C0a: 'c0a', C0b: 'c0b', C2: 'c2' };
const sample = freeze.scoredInputs[model];

function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
}

function queries(file) {
    return read(file).trimEnd().split('\n').map(JSON.parse);
}

function checkpoint(condition) {
    return path.join(results, `20b-${conditions[condition]}.sqlite`);
}

function savedIds(filename) {
    if (!fs.existsSync(filename)) return new Set();
    const db = new DatabaseSync(filename, { readOnly: true });
    try {
        return new Set(db.prepare('SELECT query_id FROM outcomes').all().map(({ query_id }) => query_id));
    } finally {
        db.close();
    }
}

function groupOffsets(offsets) {
    const batches = [];
    for (const offset of offsets) {
        const last = batches.at(-1);
        if (last && last.offset + last.limit === offset) last.limit++;
        else batches.push({ offset, limit: 1 });
    }
    return batches;
}

function verifyInputs() {
    assert.equal(process.version, freeze.runtime);
    assert.equal(require('../../../server/node_modules/groq-sdk/package.json').version, freeze.groqSdk);
    const expected = {
        ...freeze.fingerprints,
        ...pacing.changedFingerprints,
        [pacing.modelConfig.path]: pacing.modelConfig.sha256,
        [sample.path]: sample.sha256,
        [freeze.pilotEvidence.path]: freeze.pilotEvidence.sha256,
    };
    for (const [file, hash] of Object.entries(expected)) {
        assert.equal(createHash('sha256').update(read(file)).digest('hex'), hash, file);
    }

    const main = queries(freeze.scoredInputs['openai/gpt-oss-120b'].path);
    const balanced = queries(sample.path);
    assert.equal(balanced.length, sample.queryCount);
    assert.equal(new Set(balanced.map(({ id }) => id)).size, sample.queryCount);
    assert.equal(balanced.filter(({ humanAmbiguous }) => humanAmbiguous).length, 10);
    const offsets = balanced.map(({ id, text, dataset, scope, humanAmbiguous }) => {
        const offset = main.findIndex((query) => query.id === id);
        assert.ok(offset >= 0, `Missing frozen query ${id}`);
        const frozen = main[offset];
        assert.equal(dataset, 'sample_supplies');
        assert.deepEqual([text, dataset, scope, humanAmbiguous],
            [frozen.text, frozen.dataset, frozen.scope, frozen.humanAmbiguous], id);
        return offset;
    });
    return { balanced, offsets, batches: groupOffsets(offsets) };
}

async function runProviderQuotaRetry(run, balanced, offsets) {
    const output = path.join(results, continuation.checkpoint);
    const saved = savedIds(checkpoint('C2'));
    assert.deepEqual(balanced.map(({ id }) => id).filter((id) => !saved.has(id)), continuation.queryIds);
    const remainingOffsets = offsets.filter((_, index) => !saved.has(balanced[index].id));
    const batch = { offset: continuation.offset, limit: continuation.queryIds.length };
    assert.deepEqual(groupOffsets(remainingOffsets), [batch]);
    assert.ok(!fs.existsSync(output), 'The one-time continuation checkpoint already exists');

    const configPath = path.join(root, pacing.modelConfig.path);
    const original = fs.readFileSync(configPath);
    const values = JSON.parse(original);
    delete values[model].tpd;
    delete values[model].dailyTokenStop;
    const amended = JSON.stringify(values, null, 4) + '\n';
    assert.equal(createHash('sha256').update(amended).digest('hex'), continuation.modelConfigSha256);
    try {
        fs.writeFileSync(configPath, amended);
        await run('C2', output, batch);
    } finally {
        fs.writeFileSync(configPath, original);
    }
}

async function main() {
    const { balanced, offsets, batches } = verifyInputs();
    if (process.argv.includes('--check')) {
        console.log(JSON.stringify({ model, batches }));
        return;
    }
    delete process.env.GROQ_API_KEY;
    require('../../../server/node_modules/dotenv').config({ path: path.join(root, 'server/.env'), quiet: true });
    assert.ok(process.env.GROQ_API_KEY?.trim(), 'GROQ_API_KEY is required for a live run');
    assert.ok(!process.env.GROQ_BASE_URL || ['https://api.groq.com', 'https://api.groq.com/']
        .includes(process.env.GROQ_BASE_URL), 'The frozen protocol uses the official Groq API');
    process.env.EVAL_MODE = '1';
    process.env.STRICT_MODEL = '1';
    process.env.EVAL_SCHEMA_SNAPSHOT = path.join(root, 'eval2/schemas/schemas_snapshot.json');

    const controller = new AbortController();
    const stop = () => controller.abort();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    async function run(condition, output, batch) {
        const summary = await runBatch({
            model, condition, output, ...batch, resume: fs.existsSync(output),
            timeoutMs: freeze.timeoutMs, promptDate: freeze.promptDate,
            execute: executeWithGroq, signal: controller.signal,
        });
        console.log(JSON.stringify({ condition, ...batch, ...summary }));
        if (!summary.failed && !summary.stopped) return true;
        process.exitCode = 2;
        return false;
    }
    try {
        if (process.argv.includes('--provider-quota-retry')) {
            await runProviderQuotaRetry(run, balanced, offsets);
            return;
        }
        const continued = savedIds(path.join(results, continuation.checkpoint));
        for (const condition of Object.keys(conditions)) {
            const output = checkpoint(condition);
            const pendingBatches = condition === 'C2'
                ? groupOffsets(offsets.filter((_, index) => !continued.has(balanced[index].id)))
                : batches;
            for (const batch of pendingBatches) {
                if (!await run(condition, output, batch)) return;
            }
        }
    } finally {
        process.removeListener('SIGINT', stop);
        process.removeListener('SIGTERM', stop);
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { verifyInputs, checkpoint, conditions, model };
