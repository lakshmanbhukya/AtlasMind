'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { verifyInterpretationCompliance } = require('../../../server/src/services/interpretationComplianceVerifier');
const settings = { full: {}, noMetric: { checkMetricBinding: false },
    noDirection: { checkSortDirection: false }, noAliases: { resolveAliases: false } };
const cases = require('../results/revision/candidates.json');
const verdicts = cases.map(({ id, arm, pipeline, digest, metric, query }) => {
    assert.equal(crypto.createHash('sha256').update(JSON.stringify(pipeline)).digest('hex'), digest);
    const result = { id, arm };
    for (const [key, options] of Object.entries(settings)) {
        const v = verifyInterpretationCompliance(pipeline, metric, query, options);
        assert.ok(!v.details?.skipped);
        result[key] = v.compliant;
    }
    return result;
});
assert.equal(new Set(verdicts.map(v => v.id + v.arm)).size, 105);
for (const arm of ['C0a', 'C0b', 'C2']) {
    const rows = verdicts.filter(v => v.arm === arm);
    assert.equal(rows.length, 35);
    console.log(arm, Object.keys(settings).map(key => rows.filter(v => v[key]).length));
}
fs.writeFileSync(path.join(__dirname, '../results/revision/verdicts.json'), JSON.stringify(verdicts, null, 2) + '\n');
