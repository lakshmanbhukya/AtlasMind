const test = require('node:test');
const assert = require('node:assert/strict');
const {index,differences,summarize,published} = require('./audit.cjs');
const {score} = require('../execution-correctness/compare.cjs');

test('detect duplicates, omitted fixtures and pipeline changes independent of order', () => {
    const a = {model:'120b',condition:'C2',id:'q',fixture:'A',pipelineHash:'x'};
    const b = {...a,fixture:'B'};
    assert.throws(()=>index([a,a]),/Duplicate/);
    const both = index([a,b]);
    assert.deepEqual(differences(both,index([b,a])),[]);
    assert.deepEqual(differences(both,index([{...a,pipelineHash:'y'}])),['120b/C2/q/A','120b/C2/q/B']);
});

test('only the nine question-level rows supply the expected counts', () => {
    const counts = published();
    assert.equal(counts['full 120b C2'].eligible,81);
    assert.equal(counts['matched 20b C2'].disagreement,10);
    const rows = index(score().trim().split('\n').map(JSON.parse));
    assert.deepEqual(summarize(rows),{counts,pairs:{both:10,gains:4,losses:7,neither:60}});
});
