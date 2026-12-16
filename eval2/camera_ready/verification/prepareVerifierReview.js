'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const freeze = require('../protocol-freeze-v1.json');
const pacingAmendments = [
    require('../groq-pacing-amendment-v1.json'),
    require('../groq-pacing-amendment-v2.json'),
];
const schemas = require('../../schemas/schemas_snapshot.json');

const runDirectory = path.join(__dirname, '../results');
const packetsDirectory = path.join(runDirectory, 'verifier-ablation');
const readRows = (name) => fs.readFileSync(path.join(__dirname, '../benchmark', name), 'utf8')
    .trim().split(/\r?\n/).map(JSON.parse);
const fingerprint = (value) => createHash('sha256').update(value).digest('hex');

function readOutcomes(checkpoint, queries) {
    const db = new DatabaseSync(path.join(runDirectory, checkpoint), { readOnly: true });
    try {
        assert.equal(db.prepare('PRAGMA application_id').get().application_id, 0x414D4251);
        const run = db.prepare('SELECT identity, prompt_date FROM run').get();
        const identity = JSON.parse(run.identity);
        assert.equal(identity.cohort, 'scored');
        assert.equal(identity.protocol, freeze.protocol);
        assert.equal(identity.provider, freeze.provider);
        assert.equal(identity.model, 'openai/gpt-oss-120b');
        assert.ok(['C0a', 'C0b', 'C2'].includes(identity.condition));
        assert.equal(run.prompt_date, freeze.promptDate);
        assert.equal(identity.requestedPromptDate, freeze.promptDate);
        assert.equal(identity.runtime, freeze.runtime);
        assert.equal(identity.temperature, freeze.decoding.temperature);
        assert.equal(identity.timeoutMs, freeze.timeoutMs);
        assert.equal(identity.exampleBank, freeze.exampleBank);
        const scoredFingerprints = { ...freeze.fingerprints };
        delete scoredFingerprints['eval2/camera_ready/benchmark/pilot-v1.json'];
        const pacing = pacingAmendments.find(({ modelConfig }) => modelConfig.sha256 === identity.modelConfig);
        if (pacing) Object.assign(scoredFingerprints, pacing.changedFingerprints);
        else assert.equal(identity.modelConfig, freeze.modelConfig.sha256);
        assert.deepEqual(identity.fingerprints, scoredFingerprints);
        const find = db.prepare('SELECT record FROM outcomes WHERE query_id = ?');
        const outcomes = queries.map(({ id }) => {
            const row = find.get(id);
            if (!row) return null;
            const record = JSON.parse(row.record);
            assert.equal(record.queryId, id);
            assert.equal(record.condition, identity.condition);
            assert.equal(record.cohort, 'scored');
            return record;
        });
        return { identity, outcomes };
    } finally {
        db.close();
    }
}

function formatCase({ id, question, intent, scope, collection, fields, pipeline }) {
    return [
        `## ${id}`, '', `**Question** — ${question}`, '', `**Intended meaning** — ${intent}`, '',
        `**Collection scope** — ${scope}`, '', `**Candidate collection** — ${collection}`, '',
        ...fields.map(({ name, fields }) => `- \`${name}\` — ${fields}`), '',
        '```json', JSON.stringify(pipeline, null, 2), '```', '',
        '**Judgment** — Correct / Incorrect / Uncertain', '', '**Rationale**', '',
    ].join('\n');
}

function main() {
    const [checkpointArg, offsetArg, label, mode] = process.argv.slice(2);
    const offset = Number(offsetArg);
    const checkpoints = (checkpointArg ?? '').split(',');
    assert.equal(new Set(checkpoints).size, checkpoints.length);
    for (const checkpoint of checkpoints) assert.match(checkpoint, /^[a-z0-9][a-z0-9_-]*\.sqlite$/i);
    assert.match(label ?? '', /^review-[a-z0-9][a-z0-9-]*$/);
    assert.ok(Number.isInteger(offset) && offset >= 0 && offset % freeze.batchSize === 0);
    assert.ok(mode === undefined || mode === '--partial');
    const queries = readRows('queries.jsonl').slice(offset, offset + freeze.batchSize);
    assert.equal(queries.length, freeze.batchSize);
    const references = new Map(readRows('reference_manifest.jsonl').map((row) => [row.id, row]));
    const sources = checkpoints.map((checkpoint) => ({ checkpoint, ...readOutcomes(checkpoint, queries) }));
    assert.equal(new Set(sources.map(({ identity }) => identity.condition)).size, 1);
    const outcomes = queries.map(({ id }, index) => {
        const matches = sources.filter(({ outcomes }) => outcomes[index]);
        assert.ok(matches.length < 2, `Duplicate completed outcome for ${id}`);
        if (mode !== '--partial') assert.equal(matches.length, 1, `Missing completed outcome for ${id}`);
        return matches[0] ? { record: matches[0].outcomes[index], checkpoint: matches[0].checkpoint } : null;
    });
    const cases = [];
    const excluded = [];
    const provenance = [];
    for (const [index, query] of queries.entries()) {
        const reference = references.get(query.id);
        const simulation = reference?.simulationIntent;
        const source = outcomes[index];
        if (!source) continue;
        const outcome = source.record;
        const finalStep = outcome.steps.at(-1);
        if (!simulation?.intendedMetric || !simulation.intendedInterpretation) {
            excluded.push({ queryId: query.id, reason: 'no_approved_metric_intent' });
            continue;
        }
        if (outcome.outcome !== 'pipeline_generated' || !finalStep?.pipeline?.length) {
            excluded.push({ queryId: query.id, reason: outcome.outcome });
            continue;
        }
        const { collection, pipeline } = finalStep;
        const id = `case-${fingerprint(JSON.stringify([query.id, collection, pipeline])).slice(0, 12)}`;
        const fields = schemas[query.dataset].collections.filter(({ name }) => query.scope.includes(name))
            .map(({ name, fields }) => ({ name, fields: fields.map(({ name, type }) => `${name} (${type})`).join(', ') }));
        cases.push({
            id, question: query.text, intent: simulation.intendedInterpretation,
            scope: query.scope.join(', '), collection, fields, pipeline,
        });
        provenance.push({
            id, queryId: query.id, checkpoint: source.checkpoint, intendedMetric: simulation.intendedMetric,
            verificationText: `${query.text}\n\nUser clarification: ${simulation.intendedInterpretation}`,
            outcomeFingerprint: fingerprint(JSON.stringify(outcome)),
        });
    }
    const missing = queries.filter((query, index) => !outcomes[index]).map(({ id }) => id);
    if (missing.length === queries.length) {
        console.log('No completed outcomes available for this packet.');
        return;
    }
    cases.sort((a, b) => a.id.localeCompare(b.id));
    const packet = [
        '# Independent pipeline review', '',
        'Judge whether each candidate implements the stated intent and respects the question’s material filters.',
        'Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.',
        'Use only the question, intent, schema, and candidate below.', '', ...cases.map(formatCase),
    ].join('\n');
    const output = path.join(packetsDirectory, label);
    fs.mkdirSync(output);
    if (cases.length) fs.writeFileSync(path.join(output, 'review-packet.md'), `${packet}\n`);
    fs.writeFileSync(path.join(output, 'internal-provenance.json'), `${JSON.stringify({
        sources: sources.map(({ checkpoint, identity }) => ({ checkpoint, identity })),
        offset, packetFingerprint: cases.length ? fingerprint(`${packet}\n`) : null,
        cases: provenance, excluded, missing,
    }, null, 4)}\n`);
    console.log(`Prepared ${cases.length} blinded candidates; excluded ${excluded.length} outcomes.`);
}

main();
