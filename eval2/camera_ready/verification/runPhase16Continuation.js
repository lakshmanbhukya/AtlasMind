'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const freeze = require('../protocol-freeze-v1.json');
const pacing = require('../groq-pacing-amendment-v2.json');
const { consumeQuota, getModelLimits, QuotaExhaustedError } = require('../../../server/src/services/quotaLimiter');

const root = path.resolve(__dirname, '../../..');
const model = 'openai/gpt-oss-120b';
const dayMs = 24 * 60 * 60 * 1000;

function verifyInputs() {
    assert.equal(process.version, freeze.runtime);
    assert.equal(require('../../../server/node_modules/groq-sdk/package.json').version, freeze.groqSdk);
    const expected = {
        ...freeze.fingerprints,
        ...pacing.changedFingerprints,
        [pacing.modelConfig.path]: pacing.modelConfig.sha256,
        [freeze.pilotEvidence.path]: freeze.pilotEvidence.sha256,
    };
    for (const [file, hash] of Object.entries(expected)) {
        const content = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
        assert.equal(createHash('sha256').update(content).digest('hex'), hash, file);
    }
}

function syncReviews({ partial = false, summary = false } = {}) {
    const args = [path.join(__dirname, 'syncPhase16Reviews.js')];
    if (partial) args.push('--partial');
    if (summary) args.push('--summary');
    const lines = execFileSync(process.execPath, args, { encoding: 'utf8' }).trimEnd().split(/\r?\n/);
    for (const update of lines.slice(0, -1)) console.log(update);
    return JSON.parse(lines.at(-1));
}

async function checkBudget(offset) {
    const limits = getModelLimits(model);
    try {
        await consumeQuota(model, 2500 + limits.maxTokens, limits);
        return true;
    } catch (error) {
        if (!(error instanceof QuotaExhaustedError)) throw error;
        const usage = JSON.parse(fs.readFileSync(path.join(root, 'eval2/state/usage.json'), 'utf8'))[model];
        console.log(JSON.stringify({
            status: 'daily_quota_hold',
            offset,
            tokensUsed: usage.tokensUsed,
            resetUtc: new Date(usage.windowStart + dayMs).toISOString(),
        }));
        process.exitCode = 3;
        return false;
    }
}

async function main() {
    verifyInputs();
    const progress = syncReviews({ summary: true });
    if (progress.nextOffset === -1) {
        console.log(JSON.stringify(progress));
        return;
    }
    assert.ok(progress.nextOffset >= pacing.phase16.firstOffset, 'A result is missing from an earlier checkpoint');
    if (!await checkBudget(progress.nextOffset)) return;

    const output = path.join('eval2/camera_ready/results', pacing.phase16.continuationCheckpoint);
    const args = [
        'eval2/camera_ready/run.js', '--model', model, '--condition', 'C0a',
        '--prompt-date', freeze.promptDate, '--timeout-ms', String(freeze.timeoutMs),
        '--offset', String(progress.nextOffset), '--limit', String(freeze.scoredInputs[model].queryCount - progress.nextOffset),
        '--output', output,
    ];
    if (fs.existsSync(path.join(root, output))) args.push('--resume');
    const env = { ...process.env };
    delete env.GROQ_API_KEY;
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
    const timer = setInterval(() => {
        try {
            syncReviews();
        } catch (error) {
            console.warn(`Review sync will retry after the next checkpoint. ${error.message}`);
        }
    }, 30000);
    try {
        const code = await new Promise((resolve, reject) => {
            child.once('error', reject);
            child.once('close', (status) => resolve(status ?? 1));
        });
        const reconciled = syncReviews({ partial: code !== 0, summary: true });
        console.log(JSON.stringify(reconciled));
        if (reconciled.nextOffset !== -1) process.exitCode = code || 2;
    } finally {
        clearInterval(timer);
    }
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
