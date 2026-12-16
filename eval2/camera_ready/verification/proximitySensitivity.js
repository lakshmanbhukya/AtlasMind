'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { analyzeAmbiguity } = require('../../../server/src/services/ambiguityGate');

const root = path.resolve(__dirname, '../../..');
const thresholds = [1, 2, 3, 4, 5];
const referenceThreshold = 3;
const inputs = {};

function readInput(name, filename) {
    const bytes = fs.readFileSync(path.join(root, filename));
    inputs[name] = { path: filename, sha256: createHash('sha256').update(bytes).digest('hex') };
    return bytes.toString('utf8');
}

function readRows(name, filename) {
    const rows = readInput(name, filename).trim().split(/\r?\n/).map(JSON.parse);
    assert.equal(rows.length, 330, filename);
    assert.equal(new Set(rows.map(({ id }) => id)).size, rows.length, filename);
    return rows;
}

const queries = readRows('labels', 'eval2/benchmark/test_split.jsonl');
const archived = new Map(readRows('archivedExtendedDecisions', 'eval2/results/gate_eval_results.jsonl')
    .map((row) => [row.id, row]));
const schemas = JSON.parse(readInput('schema', 'eval2/schemas/schemas_snapshot.json'));
readInput('gate', 'server/src/services/ambiguityGate.js');

const observations = queries.map(({ id, dataset, scope, text, category, scopeCapable, humanAmbiguous }) => {
    const prior = archived.get(id);
    assert.ok(prior, id);
    assert.deepEqual([prior.dataset, prior.scope, prior.text], [dataset, scope, text], id);
    assert.equal(typeof humanAmbiguous, 'boolean', id);
    assert.equal(typeof scopeCapable, 'boolean', id);
    const collections = schemas[dataset].collections.filter(({ name }) => scope.includes(name));
    assert.equal(collections.length, scope.length, id);
    const schema = { database: schemas[dataset].database, collections };
    const decisions = Object.fromEntries(thresholds.map((threshold) => {
        const { result } = analyzeAmbiguity(text, schema, { useDefaultSettings: true, proximityThreshold: threshold });
        return [threshold, result?.needsClarification ? 'ASK' : 'CLEAR'];
    }));
    const defaultAnalysis = analyzeAmbiguity(text, schema, { useDefaultSettings: true });
    assert.equal(defaultAnalysis.diagnostics.proximityThreshold, referenceThreshold, id);
    assert.equal(defaultAnalysis.result?.needsClarification ? 'ASK' : 'CLEAR', prior.gateDecision, id);
    assert.equal(decisions[referenceThreshold], prior.gateDecision, id);
    assert.ok(!thresholds.some((threshold, index) =>
        decisions[thresholds[index - 1]] === 'CLEAR' && decisions[threshold] === 'ASK'), id);

    const label = category === 'OOS_UNSCORED' ? 'unscored' : (humanAmbiguous && scopeCapable ? 'ambiguous' : 'clear');
    return { id, dataset, category, text, label, decisions };
});

const scored = observations.filter(({ label }) => label !== 'unscored');
const ambiguous = scored.filter(({ label }) => label === 'ambiguous');
const clear = scored.filter(({ label }) => label === 'clear');
assert.equal(scored.length, 318);
assert.equal(ambiguous.length, 69);

const settings = thresholds.map((threshold) => {
    const TP = ambiguous.filter(({ decisions }) => decisions[threshold] === 'ASK').length;
    const FP = clear.filter(({ decisions }) => decisions[threshold] === 'ASK').length;
    const FN = ambiguous.length - TP;
    const TN = clear.length - FP;
    return {
        threshold,
        confusionMatrix: { TP, FP, TN, FN },
        recall: TP / (TP + FN),
        precision: TP / (TP + FP),
        f1: 2 * TP / (2 * TP + FP + FN),
        unnecessaryClarificationRate: FP / (FP + TN),
        changedIdsFromReference: observations.filter(({ decisions }) => decisions[threshold] !== decisions[referenceThreshold])
            .map(({ id }) => id),
    };
});
assert.deepEqual(settings.find(({ threshold }) => threshold === referenceThreshold).confusionMatrix,
    { TP: 38, FP: 35, TN: 214, FN: 31 });

const report = {
    inputs,
    referenceThreshold,
    cohort: {
        replayed: observations.length,
        scored: scored.length,
        ambiguous: ambiguous.length,
        clear: clear.length,
        unscored: observations.length - scored.length,
    },
    scoring: 'Exclude OOS_UNSCORED. Among scored cases, humanAmbiguous && scopeCapable defines ambiguity. ASK is positive.',
    gateSettings: { useDefaultSettings: true },
    referenceMatchesArchivedDecisions: observations.length,
    settings,
    changedQueries: observations.filter(({ decisions }) => thresholds.some((threshold) =>
        decisions[threshold] !== decisions[referenceThreshold])),
};

const output = path.join(root, 'eval2/camera_ready/results/proximity/summary.json');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(report, null, 4)}\n`);
console.log(path.relative(root, output));
