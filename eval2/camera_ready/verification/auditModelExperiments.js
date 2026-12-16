'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { checkPipelineFilterCriteria } = require('../../runners/referencePipelines');
const { verifyInterpretationCompliance } = require('../../../server/src/services/interpretationComplianceVerifier');
const intentions = require('../../benchmark/hidden_intentions.json');

const root = path.resolve(__dirname, '../../..');
const configs = ['C0a', 'C0b', 'C2'];
const nemotron = 'models/nemotron-3-ultra-550b-a55b/results';

function read(relative) {
    return fs.readFileSync(path.join(root, relative), 'utf8');
}

function jsonl(relative) {
    return parseJsonl(read(relative));
}

function parseJsonl(contents) {
    return contents.split(/\r?\n/).filter(Boolean).map(JSON.parse);
}

const sample = jsonl('eval2/benchmark/balanced_sample.jsonl');
const byId = new Map(sample.map((row) => [row.id, row]));
assert.equal(sample.length, 25);
assert.equal(byId.size, 25);
assert.equal(sample.filter(({ humanAmbiguous }) => humanAmbiguous).length, 10);
assert.ok(sample.every(({ dataset }) => dataset === 'sample_supplies'));

function auditRun(directory, model, allowIncomplete = false) {
    const source = `${directory}/fair_comparison_records.jsonl`;
    const content = fs.readFileSync(path.join(root, source));
    const index = new Map();
    const scoreDisagreements = [];
    for (const row of parseJsonl(content.toString('utf8'))) {
        const item = byId.get(row.queryId);
        const key = `${row.config}/${row.queryId}`;
        assert.ok(item && configs.includes(row.config) && !index.has(key), `${source}: ${key}`);
        assert.deepEqual([row.dataset, row.category, row.humanAmbiguous, row.model],
            [item.dataset, item.category, item.humanAmbiguous, model], key);
        index.set(key, row);
        const expectedMetric = intentions[item.id]?.intendedMetric ?? item.goldCandidate;
        const replay = item.humanAmbiguous
            ? row.pipeline.length > 0 && verifyInterpretationCompliance(row.pipeline, expectedMetric, item.text).compliant
            : checkPipelineFilterCriteria(item.id, row.pipeline);
        if (replay !== row.isIntendedMatch) scoreDisagreements.push(key);
    }
    const complete = index.size === configs.length * byId.size;
    if (!allowIncomplete) assert.ok(complete, `Incomplete comparison: ${source}`);

    const stored = complete ? JSON.parse(read(`${directory}/fair_comparison_summary.json`)) : null;
    const counts = Object.fromEntries(configs.map((config) => {
        const rows = [...index.values()].filter((row) => row.config === config);
        const metrics = {
            total: rows.length,
            correctCount: rows.filter((row) => row.isIntendedMatch).length,
            ambTotal: rows.filter((row) => row.humanAmbiguous).length,
            silentCount: rows.filter((row) => row.humanAmbiguous && row.isSilentAssumption).length,
            clrTotal: rows.filter((row) => !row.humanAmbiguous).length,
            unnecCount: rows.filter((row) => !row.humanAmbiguous &&
                (row.askedClarification || row.wasUnnecessaryClarification)).length,
            unresolvedCount: rows.filter((row) => row.wasUnresolved).length,
            avgTurns: rows.length
                ? (rows.reduce((sum, row) => sum + row.clarificationTurns, 0) / rows.length).toFixed(2)
                : null,
        };
        if (stored) {
            for (const [metric, value] of Object.entries(metrics)) {
                assert.equal(value, stored[config][metric], `${source}: ${config} ${metric}`);
            }
        }
        return [config, { ...metrics, askedCount: rows.filter((row) => row.askedClarification).length }];
    }));
    const sha256 = createHash('sha256').update(content).digest('hex');
    return { index, summary: { source, model, sha256, records: index.size, counts, scoreDisagreements } };
}

const muse = auditRun('models/muse-ember-1.1/results', 'meta/muse-ember-1.1:free');
const original = auditRun(`${nemotron}/nim`, 'nvidia/nemotron-3-ultra-550b-a55b');
const rerun = auditRun(`${nemotron}/nim/schema-fields`, 'nvidia/nemotron-3-ultra-550b-a55b');
const chat = auditRun('models/chat-exploratory/results', 'chat-authored-exploratory');
const changes = [];
for (const [key, before] of original.index) {
    const after = rerun.index.get(key);
    if (before.clarificationSource !== 'llm') {
        assert.deepEqual(after, before, `Unexpected change in retained record ${key}`);
    } else {
        assert.equal(before.wasUnresolved, true, key);
        assert.equal(after.wasUnresolved, false, key);
        if (after.askedClarification) {
            assert.equal(after.clarificationTrace?.field, intentions[after.queryId]?.intendedMetric, key);
            assert.equal(after.clarificationTrace?.status, 200, key);
        }
        changes.push({ key, askedAgain: after.askedClarification, intendedMatchAfter: after.isIntendedMatch });
    }
}
assert.equal(changes.length, 12);
const pilot = jsonl(`${nemotron}/pilot_default_reasoning.jsonl`);
assert.equal(pilot.length, 1);
assert.equal(pilot[0].model, 'nvidia/nemotron-3-ultra-550b-a55b:free');
const glm = auditRun('models/glm-5.3/results', 'z-ai/glm-5.3:free', true);
const antigravity = ['low', 'medium', 'high', 'xhigh'].flatMap((effort) => {
    const model = `gemini-4-hydrogen-${effort}`;
    const directory = `models/antigravity/${model}/results`;
    if (!fs.existsSync(path.join(root, directory, 'fair_comparison_records.jsonl'))) return [];
    return [auditRun(directory, model, true).summary];
});
console.log(JSON.stringify({
    runs: [muse.summary, original.summary, rerun.summary, chat.summary],
    nemotronRerun: { retained: original.index.size - changes.length, replaced: changes },
    excludedRecords: { nemotronOpenRouterPilot: pilot.length },
    glmRetry: glm.summary,
    antigravity,
}, null, 4));
