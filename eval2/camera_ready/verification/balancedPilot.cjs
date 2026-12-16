'use strict';
// Separate three-question pilot. One "strongest" paraphrase per database.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { runBatch, executeWithGroq } = require('../run');
const freeze = require('../protocol-freeze-v1.json');
const root = path.resolve(__dirname, '../../..');
const questions = fs.readFileSync(path.join(__dirname,'../benchmark/queries.jsonl'),'utf8').trim().split(/\r?\n/).map(JSON.parse);
const offsets = [37, 47, 54];
assert.deepEqual(offsets.map(i => questions[i].id), ['supplies-0089','analytics-0209','mflix-0312']);
assert.ok(offsets.every(i => questions[i].humanAmbiguous && questions[i].category === 'AMB_PARA'));
async function run() {
    if (!process.argv.includes('--live')) return;
    require('../../../server/node_modules/dotenv').config({ path: path.join(root, 'server/.env'), quiet: true });
    assert.ok(process.env.GROQ_API_KEY?.trim());
    assert.ok(!process.env.GROQ_BASE_URL || /^https:\/\/api\.groq\.com\/?$/.test(process.env.GROQ_BASE_URL));
    process.env.EVAL_MODE = '1';
    process.env.STRICT_MODEL = '1';
    process.env.EVAL_SCHEMA_SNAPSHOT = path.join(root, 'eval2/schemas/schemas_snapshot.json');
    for (const size of ['20b','120b']) {
        for (const condition of ['C0a','C0b','C2']) {
            const output = path.join(__dirname, '../results', 'balanced-' + size + '-' + condition.toLowerCase() + '.sqlite');
            for (const offset of offsets) {
                const summary = await runBatch({ model: 'openai/gpt-oss-' + size, condition, output,
                    offset, limit: 1, resume: fs.existsSync(output), timeoutMs: freeze.timeoutMs,
                    promptDate: freeze.promptDate, execute: executeWithGroq, signal: new AbortController().signal });
                console.log(size, condition, offset, summary);
                if (summary.failed || summary.stopped) throw new Error('Stopped on provider failure');
            }
        }
    }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
