'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { analyzeAmbiguity } = require('../../../server/src/services/ambiguityGate');
const { contextualReason } = require('./contextualGate');
const { inputs } = require('../results/proximity/summary.json');

const root = path.resolve(__dirname, '../../..');
const output = path.join(__dirname, '../results/semantic');
const ruleHash = 'f88b1d3ef4919d7a2a3441c4e6bc46c781f6397250a0d239d004fba5ecb28b19';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(fs.readFileSync(require.resolve('./contextualGate'), 'utf8').replace(/\r\n/g, '\n')), ruleHash);
for (const input of Object.values(inputs)) {
    assert.equal(digest(fs.readFileSync(path.join(root, input.path))), input.sha256, input.path);
}
function readRows(input) {
    return fs.readFileSync(path.join(root, input.path), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
}
const archived = new Map(readRows(inputs.archivedExtendedDecisions).map((row) => [row.id, row]));
const schemas = JSON.parse(fs.readFileSync(path.join(root, inputs.schema.path), 'utf8'));
const queries = readRows(inputs.labels);
assert.equal(new Set(queries.map(({ id }) => id)).size, 330);
assert.equal(new Set(queries.map(({ text }) => text.toLowerCase())).size, 330);

function evaluate({ text, schema }, contextual) {
    const { result, diagnostics } = analyzeAmbiguity(text, schema, { useDefaultSettings: true });
    const baseline = Boolean(result?.needsClarification);
    const reason = contextual && !baseline ? contextualReason(text, schema, diagnostics) : null;
    return { baseline, ask: baseline || Boolean(reason), reason, gateReason: diagnostics.reason };
}

// Post-hoc descriptions of misses. These categories never enter the detector.
function classifyMiss({ category, text }) {
    if (category === 'CLR_AGG') {
        if (/age group/i.test(text)) return 'age bands';
        if (/runtime/i.test(text)) return 'runtime bands';
        return 'time intervals';
    }
    assert.equal(category, 'AMB_PARA');
    if (/reception|reputation|among viewers/i.test(text)) return 'audience or critic preference';
    if (/impact|results|outcome|success|particularly well/i.test(text)) return 'performance or impact';
    return 'relative prominence';
}

const scored = [];
for (const query of queries) {
    const { id, text, dataset, scope, category, humanAmbiguous, scopeCapable } = query;
    const collections = schemas[dataset].collections.filter(({ name }) => scope.includes(name));
    assert.equal(collections.length, scope.length, id);
    const input = { text, schema: { database: schemas[dataset].database, collections } };
    const decision = evaluate(input, true);
    assert.equal(decision.baseline ? 'ASK' : 'CLEAR', archived.get(id).gateDecision, id);
    if (category === 'OOS_UNSCORED') continue;
    const ambiguous = humanAmbiguous && scopeCapable;
    const miss = ambiguous && !decision.baseline ? classifyMiss(query) : null;
    scored.push({ input, record: { id, dataset, text, category, ambiguous, miss, ...decision } });
}
assert.equal(scored.length, 318);
const heldOut = scored.filter(({ record }) => record.dataset !== 'sample_supplies');

function summarize(rows, key) {
    const positives = rows.filter((row) => row.ambiguous);
    const negatives = rows.filter((row) => !row.ambiguous);
    function rate(group) {
        const count = group.filter((row) => row[key]).length;
        return { count, n: group.length, rate: group.length ? count / group.length : null };
    }
    const strata = ['AMB_LEX', 'AMB_PARA', 'CLR_AGG'];
    return {
        recall: rate(positives), falsePositives: rate(negatives),
        recallByCategory: Object.fromEntries(strata.map((category) =>
            [category, rate(positives.filter((row) => row.category === category))])),
    };
}

function comparison(sample) {
    const rows = sample.map(({ record }) => record);
    return {
        n: rows.length, baseline: summarize(rows, 'baseline'), contextual: summarize(rows, 'ask'),
        addedTrue: rows.filter((row) => row.reason && row.ambiguous).map(({ id }) => id),
        addedFalse: rows.filter((row) => row.reason && !row.ambiguous).map(({ id }) => id),
    };
}
const misses = scored.map(({ record }) => record).filter(({ miss }) => miss);
assert.equal(misses.length, 31);
const report = {
    inputs, ruleHash, replayed: queries.length, scored: scored.length,
    developmentDatabase: 'sample_supplies',
    missesByType: Object.fromEntries(Object.entries(Object.groupBy(misses, (row) => row.miss))
        .map(([name, rows]) => [name, rows.map(({ id }) => id)])),
    heldOut: comparison(heldOut),
    perDatabase: Object.fromEntries(['sample_analytics', 'sample_mflix'].map((dataset) =>
        [dataset, comparison(heldOut.filter(({ record }) => record.dataset === dataset))])),
    records: scored.map(({ record }) => record),
};
const filename = path.join(output, 'summary.json');
if (process.argv.includes('--write')) {
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(filename, JSON.stringify(report, null, 2) + '\n');
}
assert.deepEqual(JSON.parse(fs.readFileSync(filename, 'utf8')), report);
console.log(JSON.stringify({ ...report.heldOut, perDatabase: report.perDatabase, misses: report.missesByType }));

function timeBatch(contextual) {
    let asked = 0;
    const start = process.hrtime.bigint();
    for (const { input } of heldOut) asked += Number(evaluate(input, contextual).ask);
    const elapsed = Number(process.hrtime.bigint() - start);
    const expected = contextual ? report.heldOut.contextual : report.heldOut.baseline;
    assert.equal(asked, expected.recall.count + expected.falsePositives.count);
    return elapsed / heldOut.length / 1000;
}
const latency = { node: process.version, platform: process.platform, arch: process.arch,
    queriesPerBatch: heldOut.length, warmupPairs: 20, unit: 'microseconds per question', pairs: [] };
for (let i = -latency.warmupPairs; i < 101; i++) {
    const pair = i % 2 === 0 ? { baseline: timeBatch(false), contextual: timeBatch(true) }
        : { contextual: timeBatch(true), baseline: timeBatch(false) };
    if (i >= 0) latency.pairs.push(pair);
}
function median(values) {
    return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}
latency.medians = {
    baseline: median(latency.pairs.map((pair) => pair.baseline)),
    contextual: median(latency.pairs.map((pair) => pair.contextual)),
    pairedChange: median(latency.pairs.map((pair) => pair.contextual - pair.baseline)),
};
if (process.argv.includes('--write')) {
    fs.writeFileSync(path.join(output, 'latency.json'), JSON.stringify(latency, null, 2) + '\n');
}
console.log(latency.medians);
