const test=require('node:test');
const {assert,read,lines}=require('./study.cjs');
const {exact,bootstrap}=require('./paired.cjs');
const {rate}=require('./metrics.cjs');
const raw=lines('comparisons.jsonl');
const pairs=JSON.parse(read('paired.json'));
test('reconstruct all paired counts directly from the two fixture decisions',()=>{
    const manifest=JSON.parse(read('manifest.json'));
    const hits=(group,id)=>{
        const rows=raw.filter(r=>r.model+' '+r.condition===group && r.id===id);
        assert.equal(rows.length,2);
        return rows.filter(r=>r.comparison==='agreement').length===2;
    };
    assert.equal(pairs.length,12);
    for(const pair of pairs) {
        const ids=pair.cohort==='full'?manifest.eligible:manifest.matched;
        const before=ids.filter(id=>hits(pair.before,id));
        const after=ids.filter(id=>hits(pair.after,id));
        const a=pair.agreement;
        assert.equal(a.n,ids.length);
        assert.equal(a.before.events,before.length);
        assert.equal(a.after.events,after.length);
        assert.deepEqual(new Set(a.gains),new Set(after.filter(id=>!before.includes(id))));
        assert.deepEqual(new Set(a.losses),new Set(before.filter(id=>!after.includes(id))));
    }
});
test('exact binomial enumeration and Wilson endpoints',()=>{
    let extreme=0;
    for(let i=0;i<2048;i++) {
        const k=i.toString(2).replaceAll('0','').length;
        if(k<=4 || k>=7) extreme++;
    }
    assert.equal(pairs[0].agreement.p,extreme/2048);
    assert.equal(exact(0,0),1);
    assert.equal(exact(0,5),1/16);
    assert.equal(rate(0,5).ci95[0],0);
    assert.equal(rate(5,5).ci95[1],1);
    assert.equal(rate(0,0).rate,null);
});
test('bootstrap limits and prior cost reconciliation',()=>{
    assert.deepEqual(bootstrap([0,0,0]).ci95,[0,0]);
    assert.deepEqual(pairs[0].costs.turns.ci95,[.23,.42]);
    assert.equal(pairs[0].costs.totalTokens.delta,(248697-262824)/100);
    assert.deepEqual(pairs[0].agreement.ci95,[-1000/81,300/81]);
});
test('human labels and indeterminate results stay separate',()=>{
    const p=pairs[0];
    assert.deepEqual(Object.values(p.strata.human).map(r=>r.n).sort((a,b)=>a-b),[16,19,46]);
    assert.equal(p.agreement.transition['indeterminate to indeterminate'],42);
    const rows=lines('questions.jsonl');
    for(const r of rows) {
        if(!r.approved) assert.equal(r.success,null);
        if(r.outcome==='indeterminate') assert.equal(r.success,0);
        if(r.unresolved) assert.equal(r.approved,false);
    }
});
