'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { verifyInterpretationCompliance } = require('../../../server/src/services/interpretationComplianceVerifier');

const casesPath = path.join(__dirname, 'verifierPilotCases.json');
const casesBytes = fs.readFileSync(casesPath);
const cases = JSON.parse(casesBytes);
const settings = [
    { id: 'full', options: {} },
    { id: 'without-metric-binding', options: { checkMetricBinding: false } },
    { id: 'without-sort-direction', options: { checkSortDirection: false } },
    { id: 'without-alias-resolution', options: { resolveAliases: false } },
];
assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);

const classify = ({ pipeline, metric, query }, options) => verifyInterpretationCompliance(pipeline, metric, query, options);
const positives = cases.filter(({ expectedCompliant }) => expectedCompliant === true).length;
const negatives = cases.filter(({ expectedCompliant }) => expectedCompliant === false).length;
assert.ok(positives > 0 && negatives > 0 && positives + negatives === cases.length);

const results = settings.map(({ id, options }) => {
    const decisions = cases.map((fixture) => {
        const verdict = classify(fixture, options);
        assert.ok(!verdict.details?.skipped, fixture.id);
        return { caseId: fixture.id, expectedCompliant: fixture.expectedCompliant, ...verdict };
    });
    const falseAcceptances = decisions.filter(({ expectedCompliant, compliant }) => !expectedCompliant && compliant).length;
    const falseRejections = decisions.filter(({ expectedCompliant, compliant }) => expectedCompliant && !compliant).length;
    return {
        id,
        options,
        falseAcceptances,
        falseAcceptanceRate: falseAcceptances / negatives,
        falseRejections,
        falseRejectionRate: falseRejections / positives,
        decisions,
    };
});

const timing = { warmupPassesPerCondition: 500, batches: 16, passesPerBatch: 400 };
function runPasses(options, passes) {
    let compliantCount = 0;
    for (let pass = 0; pass < passes; pass += 1) {
        for (const fixture of cases) {
            if (classify(fixture, options).compliant) compliantCount += 1;
        }
    }
    return compliantCount;
}

for (const { options } of settings) runPasses(options, timing.warmupPassesPerCondition);
const batchMeans = new Map(settings.map(({ id }) => [id, []]));
for (let batch = 0; batch < timing.batches; batch += 1) {
    for (let offset = 0; offset < settings.length; offset += 1) {
        const { id, options } = settings[(batch + offset) % settings.length];
        const start = performance.now();
        const count = runPasses(options, timing.passesPerBatch);
        const elapsed = performance.now() - start;
        const expectedCount = results.find((result) => result.id === id).decisions.filter(({ compliant }) => compliant).length;
        assert.equal(count, expectedCount * timing.passesPerBatch);
        batchMeans.get(id).push(elapsed * 1000 / (timing.passesPerBatch * cases.length));
    }
}

for (const result of results) {
    const samples = batchMeans.get(result.id);
    const sorted = [...samples].sort((a, b) => a - b);
    const middle = sorted.length / 2;
    result.latencyMicros = {
        batchMeans: samples,
        medianBatchMean: (sorted[middle - 1] + sorted[middle]) / 2,
    };
}
for (const result of results) {
    result.latencyMicros.deltaFromFull = result.latencyMicros.medianBatchMean - results[0].latencyMicros.medianBatchMean;
}

const report = {
    status: 'controlled-pilot',
    cohort: { cases: cases.length, positives, negatives, independentlyReviewed: false },
    casesSha256: createHash('sha256').update(casesBytes).digest('hex'),
    verifierSha256: createHash('sha256')
        .update(fs.readFileSync(require.resolve('../../../server/src/services/interpretationComplianceVerifier'))).digest('hex'),
    timing: { ...timing, node: process.version, platform: process.platform, arch: process.arch },
    arrayGrouping: 'No separate verdict condition. Unwind contributes diagnostics and group accumulators feed alias resolution.',
    settings: results,
};
console.log(JSON.stringify(report, null, 4));
