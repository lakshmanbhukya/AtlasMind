'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const queries = require('../benchmark/pilot-v1.json');

const model = 'openai/gpt-oss-120b';
const expectedIds = queries.map(({ id }) => id).sort();
const conditions = ['C0a', 'C0b', 'C2'];

function inspectPilot(filename, condition) {
    const db = new DatabaseSync(filename, { readOnly: true });
    try {
        const run = db.prepare('SELECT identity, prompt_date FROM run WHERE id = 1').get();
        const identity = JSON.parse(run.identity);
        assert.equal(identity.cohort, 'pilot-v1', filename);
        assert.equal(identity.model, model, filename);
        assert.equal(identity.condition, condition, filename);
        const ids = Array.from(db.prepare('SELECT query_id FROM queries ORDER BY query_id').all(), ({ query_id }) => query_id);
        assert.deepEqual(ids, expectedIds, filename);

        const outcomes = Array.from(db.prepare('SELECT query_id, record FROM outcomes ORDER BY query_id').all(), ({ query_id, record }) => {
            const row = JSON.parse(record);
            assert.ok(expectedIds.includes(query_id), filename);
            assert.equal(row.queryId, query_id, filename);
            assert.equal(row.cohort, 'pilot-v1', filename);
            assert.equal(row.model, model, filename);
            assert.equal(row.condition, condition, filename);
            assert.equal(row.promptDate, run.prompt_date, filename);
            assert.equal(row.pipelineShape.reason, 'development_pilot', filename);
            assert.equal(row.execution.reason, 'development_pilot', filename);
            return {
                queryId: row.queryId,
                outcome: row.outcome,
                clarification: row.clarification,
                durationMs: row.durationMs,
                steps: row.steps.map(({ type, diagnostics }) => ({
                    type,
                    model: diagnostics?.model,
                    exampleIds: diagnostics?.promptExampleIds,
                    gate: diagnostics?.gate,
                    compliance: diagnostics?.compliance,
                    pipelineValidated: diagnostics?.pipelineValidated,
                    usage: diagnostics?.usage,
                    timings: diagnostics?.timings,
                    retries: diagnostics?.retries,
                    jsonModeUsed: diagnostics?.jsonModeUsed,
                })),
            };
        });
        const present = new Set(outcomes.map(({ queryId }) => queryId));
        const failures = Array.from(db.prepare('SELECT record FROM failures ORDER BY attempt').all(), ({ record }) => {
            const { queryId, failure, durationMs } = JSON.parse(record);
            return { queryId, kind: failure.kind, status: failure.status, retryAfter: failure.retryAfter, durationMs };
        });
        return { identity, promptDate: run.prompt_date, outcomes, failures, missingIds: expectedIds.filter((id) => !present.has(id)) };
    } finally {
        db.close();
    }
}

if (require.main === module) {
    const directory = path.join(__dirname, '../results');
    const runs = conditions.map((condition) => {
        const filename = path.join(directory, `pilot-120b-${condition.toLowerCase()}.sqlite`);
        return fs.existsSync(filename) ? inspectPilot(filename, condition) : { missingIds: expectedIds };
    });
    const sharedSettings = runs.filter(({ identity }) => identity).map(({ identity, promptDate }) => {
        const { condition, ...settings } = identity;
        return JSON.stringify({ settings, promptDate });
    });
    const consistentSettings = new Set(sharedSettings).size <= 1;
    const complete = consistentSettings && runs.every(({ missingIds }) => missingIds.length === 0);
    console.log(JSON.stringify({ complete, consistentSettings, runs: Object.fromEntries(conditions.map((condition, index) =>
        [condition, runs[index]])) }, null, 4));
    if (!complete) process.exitCode = 2;
}

module.exports = { inspectPilot };
