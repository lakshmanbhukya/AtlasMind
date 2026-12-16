const {assert,lines,read}=require('./study.cjs');
const test=require('node:test');
const rows=lines('review.jsonl');
const candidates=require('./review-data.cjs');
const main=rows.filter(x=>x.group==='120b C2');
test('all keys and frozen statuses preserved',()=>{
    const keys=rs=>rs.map(r=>[r.group,r.id,r.outcome]);
    assert.deepEqual(keys(rows),keys(lines('questions.jsonl')));
    assert.equal(new Set(rows.map(r=>r.group+r.id)).size,375);
    assert.equal(rows.filter(r=>r.checks.length===2).length,375);
});
test('six losses have excess rows, one loses receipt identity',()=>{
    const {losses,gains}=JSON.parse(read('paired.json'))[0].agreement;
    const lost=main.filter(r=>losses.includes(r.id));
    assert.equal(lost.length,7);
    assert.equal(lost.filter(r=>r.limit===20 && r.checks.every(c=>
        c.returned===18 && c.required===10 && c.prefix==='agreement')).length,6);
    assert.equal(lost.filter(r=>r.checks.every(c=>c.sameReceiptDates)).length,1);
    assert.equal(main.filter(r=>gains.includes(r.id)&&r.outcome==='agreement').length,4);
});
test('checked C2 disagreements separate prefix evidence from missing trade indices',()=>{
    const checked=main.filter(r=>r.verifier==='compliant' && r.outcome==='disagreement');
    assert.equal(checked.length,20);
    assert.equal(checked.filter(r=>r.checks.every(c=>c.prefix==='agreement')).length,17);
    assert.equal(checked.filter(r=>r.checks.every(c=>c.tradeAmountPrefix)).length,3);
    assert.equal(main.filter(r=>r.checks.every(c=>c.visibleNameAndMetric)).length,17);
});
test('direct counterexamples survive missing identities',()=>{
    const find=id=>candidates.find(r=>r.id===id && r.group==='120b C2');
    const film=find('mflix-0312'), item=find('supplies-0023');
    assert.equal(film.a.rows[0].title,'Title 0');
    assert.equal(film.ref.rows[0].title,'Title 1');
    assert.equal(item.a.rows[0].totalQuantity.$numberInt,'36');
    assert.equal(item.ref.rows[0].metricValue.$numberInt,'31');
    assert.equal(item.outcome,'indeterminate');
});
