'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const freeze = require('../protocol-freeze-v1.json');
const pacingV1 = require('../groq-pacing-amendment-v1.json');
const pacingV2 = require('../groq-pacing-amendment-v2.json');
const { phase16 } = pacingV2;

const results = path.join(__dirname, '../results');
const model = 'openai/gpt-oss-120b';
const queries = fs.readFileSync(path.join(__dirname, '../benchmark/queries.jsonl'), 'utf8')
    .trimEnd().split(/\r?\n/).map(JSON.parse);
const queryIds = queries.map(({ id }) => id);
const expectedIds = new Set(queryIds);
assert.equal(queryIds.length, freeze.scoredInputs[model].queryCount);
assert.equal(expectedIds.size, queryIds.length, 'Duplicate frozen query IDs');

const checkpoints = new Map([
    [pacingV1.phase16.originalCheckpoint, freeze.modelConfig.sha256],
    [pacingV1.phase16.continuationCheckpoint, pacingV1.modelConfig.sha256],
    [phase16.continuationCheckpoint, pacingV2.modelConfig.sha256],
]);
const completed = new Map();
const attempts = [];
const outcomeCounts = {};
const tokens = { prompt: 0, completion: 0, total: 0, responses: 0 };
let totalOutcomeDurationMs = 0;
for (const [checkpoint, modelConfig] of checkpoints) {
    const filename = path.join(results, checkpoint);
    if (checkpoint === phase16.continuationCheckpoint && !fs.existsSync(filename)) continue;
    const db = new DatabaseSync(filename, { readOnly: true, timeout: 5000 });
    try {
        const run = db.prepare('SELECT identity, prompt_date FROM run WHERE id = 1').get();
        const identity = JSON.parse(run.identity);
        assert.equal(run.prompt_date, freeze.promptDate, checkpoint);
        assert.equal(identity.protocol, freeze.protocol, checkpoint);
        assert.equal(identity.cohort, 'scored', checkpoint);
        assert.equal(identity.model, model, checkpoint);
        assert.equal(identity.condition, 'C0a', checkpoint);
        assert.equal(identity.provider, freeze.provider, checkpoint);
        assert.equal(identity.modelConfig, modelConfig, checkpoint);
        for (const { query_id, record } of db.prepare('SELECT query_id, record FROM outcomes').iterate()) {
            assert.ok(expectedIds.has(query_id), `Unexpected Phase 16 result for ${query_id}`);
            assert.ok(!completed.has(query_id), `Duplicate Phase 16 result for ${query_id}`);
            const { queryId, outcome, durationMs, steps } = JSON.parse(record);
            assert.equal(queryId, query_id, checkpoint);
            assert.ok(outcome, `Missing outcome for ${queryId}`);
            completed.set(query_id, { checkpoint, outcome });
            outcomeCounts[outcome] = (outcomeCounts[outcome] ?? 0) + 1;
            totalOutcomeDurationMs += durationMs;
            for (const { diagnostics } of steps) {
                const usage = diagnostics?.usage;
                if (!usage) continue;
                tokens.prompt += usage.prompt_tokens ?? 0;
                tokens.completion += usage.completion_tokens ?? 0;
                tokens.total += usage.total_tokens ?? 0;
                tokens.responses += 1;
            }
        }
        for (const { query_id, record } of db.prepare('SELECT query_id, record FROM failures ORDER BY attempt').iterate()) {
            assert.ok(expectedIds.has(query_id), `Unexpected Phase 16 attempt for ${query_id}`);
            const { queryId, failure, durationMs } = JSON.parse(record);
            assert.equal(queryId, query_id, checkpoint);
            const { kind, status, retryAfter } = failure;
            attempts.push({ queryId, checkpoint, kind, status, retryAfter, durationMs });
        }
    } finally {
        db.close();
    }
}

for (let offset = 0; offset < queries.length; offset += freeze.batchSize) {
    const batch = queries.slice(offset, offset + freeze.batchSize);
    const count = batch.filter(({ id }) => completed.has(id)).length;
    const partial = count > 0 && count < batch.length && process.argv.includes('--partial');
    if (count !== batch.length && !partial) continue;
    const label = `review-${String(1 + offset / freeze.batchSize).padStart(3, '0')}${partial ? '-partial' : ''}`;
    if (fs.existsSync(path.join(results, 'verifier-ablation', label))) continue;
    const inputs = [...new Set(batch.map(({ id }) => completed.get(id)?.checkpoint).filter(Boolean))];
    const args = [path.join(__dirname, 'prepareVerifierReview.js'), inputs.join(','), offset, label];
    if (partial) args.push('--partial');
    const output = execFileSync(process.execPath, args, { encoding: 'utf8' }).trimEnd();
    console.log(`${label}: ${output}`);
}
const progress = {
    completed: completed.size,
    failures: attempts.length,
    nextOffset: queryIds.findIndex((id) => !completed.has(id)),
};
if (process.argv.includes('--summary')) {
    const summary = {
        protocol: freeze.protocol,
        model,
        condition: 'C0a',
        promptDate: freeze.promptDate,
        expected: queryIds.length,
        ...progress,
        outcomeCounts,
        reportedOutcomeTokens: tokens,
        totalOutcomeDurationMs,
        failureAttempts: attempts,
        queries: queryIds.map((queryId) => ({
            queryId,
            ...(completed.get(queryId) ?? { outcome: 'missing' }),
        })),
    };
    fs.writeFileSync(path.join(results, '120b-c0a-summary.json'), JSON.stringify(summary, null, 4) + '\n');
}
console.log(JSON.stringify(progress));
