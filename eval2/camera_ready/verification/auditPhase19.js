'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const freeze = require('../protocol-freeze-v1.json');
const pacing = require('../groq-pacing-amendment-v2.json');
const earlierPacing = require('../groq-pacing-amendment-v1.json');
const providerPacing = require('../phase18-provider-quota-amendment.json');
const continuation = require('../phase19-provider-quota-amendment.json');
const { verifyInputs, checkpoint, conditions, model } = require('./runPhase19');

const results = path.join(__dirname, '../results');
const mainModel = 'openai/gpt-oss-120b';
const knownPacing = new Map([
    [freeze.modelConfig.sha256, {}],
    [earlierPacing.modelConfig.sha256, earlierPacing.changedFingerprints],
    [pacing.modelConfig.sha256, pacing.changedFingerprints],
    [providerPacing.modelConfig.sha256, pacing.changedFingerprints],
    [continuation.modelConfigSha256, pacing.changedFingerprints],
]);

function readCheckpoint(filename, modelId, condition, expectedIds, expectedPacing) {
    const outcomes = new Map();
    if (!fs.existsSync(filename)) return { outcomes, failures: [] };
    const db = new DatabaseSync(filename, { readOnly: true });
    try {
        assert.equal(db.prepare('PRAGMA quick_check').get().quick_check, 'ok', filename);
        const run = db.prepare('SELECT identity, prompt_date FROM run').get();
        const identity = JSON.parse(run.identity);
        assert.deepEqual([identity.model, identity.condition, identity.protocol, identity.cohort, run.prompt_date],
            [modelId, condition, freeze.protocol, 'scored', freeze.promptDate], filename);
        assert.deepEqual(
            [identity.provider, identity.temperature, identity.timeoutMs, identity.exampleBank,
                identity.runtime, identity.requestedPromptDate],
            [freeze.provider, freeze.decoding.temperature, freeze.timeoutMs, freeze.exampleBank,
                freeze.runtime, freeze.promptDate],
            filename,
        );
        assert.ok(knownPacing.has(identity.modelConfig), `Unknown pacing in ${filename}`);
        if (expectedPacing) assert.equal(identity.modelConfig, expectedPacing, filename);
        const expectedFingerprints = { ...freeze.fingerprints, ...knownPacing.get(identity.modelConfig) };
        delete expectedFingerprints['eval2/camera_ready/benchmark/pilot-v1.json'];
        assert.deepEqual(identity.fingerprints, expectedFingerprints, filename);
        for (const { query_id, record } of db.prepare('SELECT query_id, record FROM outcomes').all()) {
            assert.ok(expectedIds.has(query_id), `Unexpected outcome ${query_id} in ${filename}`);
            const row = JSON.parse(record);
            assert.deepEqual([row.model, row.condition, row.queryId, row.promptDate],
                [modelId, condition, query_id, freeze.promptDate], filename);
            outcomes.set(query_id, row);
        }
        const failures = db.prepare('SELECT record FROM failures ORDER BY attempt').all().map(({ record }) => {
            const { queryId, failure, startedAt, durationMs } = JSON.parse(record);
            assert.ok(expectedIds.has(queryId), `Unexpected failed query ${queryId} in ${filename}`);
            return { queryId, ...failure, startedAt, durationMs };
        });
        return { outcomes, failures };
    } finally {
        db.close();
    }
}

function summarize(rows) {
    const summary = {
        outcomes: {}, clarification: {}, clarificationSources: {}, verifier: {},
        pipelineShape: {}, execution: {}, responseFormats: {},
        ambiguous: 0, ambiguousWithNoClarification: 0, clear: 0, clearWithClarification: 0,
        turns: 0, totalDurationMs: 0, reportedTokens: { prompt: 0, completion: 0, total: 0, responses: 0 },
    };
    function count(table, key) {
        table[key] = (table[key] ?? 0) + 1;
    }
    for (const row of rows) {
        count(summary.outcomes, row.outcome);
        count(summary.clarification, row.clarification?.status ?? 'unavailable');
        if (row.clarification?.source) count(summary.clarificationSources, row.clarification.source);
        const compliance = row.steps.at(-1)?.diagnostics?.compliance;
        count(summary.verifier, compliance?.checked ? (compliance.compliant ? 'compliant' : 'noncompliant') : 'unchecked');
        count(summary.pipelineShape, row.pipelineShape.status);
        count(summary.execution, row.execution.status);
        if (row.humanAmbiguous) {
            summary.ambiguous++;
            if (row.clarification?.status === 'not_requested') summary.ambiguousWithNoClarification++;
        } else {
            summary.clear++;
            if (row.steps.some(({ needsClarification }) => needsClarification)) summary.clearWithClarification++;
        }
        summary.turns += row.clarification?.turns ?? 0;
        summary.totalDurationMs += row.durationMs;
        for (const { diagnostics } of row.steps) {
            const usage = diagnostics?.usage;
            if (!usage) continue;
            count(summary.responseFormats, diagnostics.jsonModeUsed === true ? 'json_object' :
                diagnostics.jsonModeUsed === false ? 'raw_json' : 'unavailable');
            summary.reportedTokens.prompt += usage.prompt_tokens;
            summary.reportedTokens.completion += usage.completion_tokens;
            summary.reportedTokens.total += usage.total_tokens;
            summary.reportedTokens.responses++;
        }
    }
    return summary;
}

function audit() {
    const { balanced } = verifyInputs();
    const sampleIds = new Set(balanced.map(({ id }) => id));
    const audit = {
        protocol: freeze.protocol, sample: freeze.scoredInputs[model], expectedRecords: sampleIds.size * 3,
        promptDate: freeze.promptDate, pacing: 'groq-pacing-amendment-v2.json', completed: 0,
        conditions: {},
    };
    for (const [condition, suffix] of Object.entries(conditions)) {
        const scored = JSON.parse(fs.readFileSync(path.join(results, `120b-${suffix}-summary.json`), 'utf8'));
        const fullIds = new Set(scored.queries.map(({ queryId }) => queryId));
        assert.equal(fullIds.size, freeze.scoredInputs[mainModel].queryCount);
        assert.equal(fullIds.size, scored.queries.length);
        const fullOutcomes = new Map();
        for (const name of new Set(scored.queries.map((row) => row.checkpoint ?? scored.checkpoint))) {
            const full = readCheckpoint(path.join(results, name), mainModel, condition, fullIds);
            for (const [id, outcome] of full.outcomes) {
                assert.ok(!fullOutcomes.has(id), `Duplicate 120B outcome ${id} in ${condition}`);
                fullOutcomes.set(id, outcome);
            }
        }
        assert.equal(fullOutcomes.size, fullIds.size);
        const phase19 = readCheckpoint(checkpoint(condition), model, condition, sampleIds, pacing.modelConfig.sha256);
        if (condition === 'C2') {
            const retryPath = path.join(results, continuation.checkpoint);
            if (fs.existsSync(retryPath)) {
                audit.continuationPacing = 'phase19-provider-quota-amendment.json';
                const retry = readCheckpoint(retryPath, model, condition, new Set(continuation.queryIds),
                    continuation.modelConfigSha256);
                for (const [id, outcome] of retry.outcomes) {
                    assert.ok(!phase19.outcomes.has(id), `Duplicate 20B C2 outcome ${id}`);
                    phase19.outcomes.set(id, outcome);
                }
                phase19.failures.push(...retry.failures);
            }
        }
        const pairs = balanced.map(({ id, humanAmbiguous }) => {
            const primary = fullOutcomes.get(id);
            const secondary = phase19.outcomes.get(id);
            assert.equal(primary?.humanAmbiguous, humanAmbiguous, id);
            if (secondary) assert.equal(secondary.humanAmbiguous, humanAmbiguous, id);
            return { id, primary, secondary };
        });
        const matched = pairs.filter(({ secondary }) => secondary);
        const generatedPairs = { both: 0, only120b: 0, only20b: 0, neither: 0 };
        for (const { primary, secondary } of matched) {
            const primaryGenerated = primary.outcome === 'pipeline_generated';
            const secondaryGenerated = secondary.outcome === 'pipeline_generated';
            if (primaryGenerated && secondaryGenerated) generatedPairs.both++;
            else if (primaryGenerated) generatedPairs.only120b++;
            else if (secondaryGenerated) generatedPairs.only20b++;
            else generatedPairs.neither++;
        }
        audit.completed += matched.length;
        audit.conditions[condition] = {
            missingIds: pairs.filter(({ secondary }) => !secondary).map(({ id }) => id),
            matchedIds: matched.map(({ id }) => id),
            '120b': summarize(matched.map(({ primary }) => primary)),
            '20b': summarize(matched.map(({ secondary }) => secondary)),
            generatedPairs,
            failureAttempts: phase19.failures,
        };
    }
    return audit;
}

if (require.main === module) {
    const report = audit();
    if (process.argv.includes('--write')) {
        fs.writeFileSync(path.join(results, '20b-matched-summary.json'), JSON.stringify(report, null, 4) + '\n');
    }
    console.log(JSON.stringify(report, null, 4));
}

module.exports = { readCheckpoint };
