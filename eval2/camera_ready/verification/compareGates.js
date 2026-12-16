'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { analyzeAmbiguity } = require('../../../server/src/services/ambiguityGate');
const schemas = require('../../schemas/schemas_snapshot.json');

const splitPath = 'eval2/benchmark/test_split.jsonl';
const baselinePath = 'evaluation_progress/data/gate_eval_results.jsonl';
const extendedPath = 'eval2/results/gate_eval_results.jsonl';

function readRows(filename) {
    const contents = fs.readFileSync(path.resolve(__dirname, '../../..', filename), 'utf8');
    return contents.trim().split(/\r?\n/).map(JSON.parse);
}

function indexDecisions(filename, expectedCount) {
    const rows = readRows(filename);
    const index = new Map(rows.map((row) => [row.id, row]));
    assert.equal(rows.length, expectedCount, filename);
    assert.equal(index.size, expectedCount, filename);
    return index;
}

const queries = readRows(splitPath);
assert.equal(queries.length, 330);
assert.equal(new Set(queries.map((query) => query.id)).size, queries.length);
const baseline = indexDecisions(baselinePath, queries.length);
const extended = indexDecisions(extendedPath, queries.length);
const transitions = { baselineClearExtendedClear: 0, baselineAskExtendedClear: 0,
    baselineAskExtendedAsk: 0, baselineClearExtendedAsk: 0 };
const decisions = queries.map(({ id, dataset, scope, text }) => {
    const earlier = baseline.get(id);
    const archived = extended.get(id);
    for (const row of [earlier, archived]) {
        assert.equal(row.text, text, id);
        assert.equal(row.dataset, dataset, id);
        assert.deepEqual(row.scope, scope, id);
        assert.ok(['ASK', 'CLEAR'].includes(row.gateDecision), id);
    }

    const collections = schemas[dataset].collections.filter((collection) => scope.includes(collection.name));
    const { result, diagnostics } = analyzeAmbiguity(text, { collections }, { useDefaultSettings: true });
    const replay = result?.needsClarification ? 'ASK' : 'CLEAR';
    assert.equal(replay, archived.gateDecision, id);
    const from = earlier.gateDecision === 'ASK' ? 'Ask' : 'Clear';
    const to = replay === 'ASK' ? 'Ask' : 'Clear';
    transitions[`baseline${from}Extended${to}`] += 1;
    return { id, baseline: earlier.gateDecision, archivedExtended: archived.gateDecision, replay, diagnostics };
});

console.log(JSON.stringify({
    split: splitPath,
    archivedBaseline: baselinePath,
    archivedExtended: extendedPath,
    queries: decisions.length,
    transitions,
    examples: decisions.filter(({ id }) => ['supplies-0014', 'supplies-0023', 'supplies-0064'].includes(id)),
}, null, 4));
