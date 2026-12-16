const test=require('node:test');
const assert=require('node:assert/strict');
const {further,controls,checks}=require('./diagnostics.cjs');
test('explicit near neighbors suppress added prompts',()=>{
    for(const [text,result] of [['Count movies by release period',true],['Count movies by release period of 5 years',false],
        ['Show the number in each runtime range',true],['Count films in 20 minute runtime ranges',false],
        ['Which assets made an impact?',true],['Which assets made an impact by total quantity?',false],
        ['Which films stand out by IMDb rating?',false]])
        assert.equal(further({text,baseline:false,ask:false,gateReason:'no_vague_term'}),result);
});
test('isolated faults, clean pipeline and incomplete evidence',()=>{
    for(const {fault,checks:c} of controls()){
        if(fault==='unknown'){assert.equal(c.combined,'abstain');continue;}
        for(const k of ['metric','grain','keys','count'])assert.equal(c[k],fault===k?'flag':fault==='grain'&&k==='keys'?'abstain':'pass');
        assert.equal(c.combined,fault==='good'?'pass':'flag');
    }
});
test('intermediate revenue alias and unspecified count',()=>{
    const q=require('../execution-correctness/review-data.cjs').find(r=>r.group==='120b C2'&&r.id==='supplies-0100');
    const c=checks(q.ref.expected,q.p);
    assert.equal(c.metric,'pass');
    assert.equal(c.count,'advisory');
});

