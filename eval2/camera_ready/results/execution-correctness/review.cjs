const {assert,read,lines,decode,hash,fixtures,write,json}=require('./study.cjs');
const {compare,key}=require('./compare.cjs');
const all=require('./review-data.cjs');
for(const step of [5,7]) for(const [name,digest] of Object.entries(JSON.parse(read('step'+step+'-hashes.json'))))
    assert.equal(hash(read(name)),digest,name);
for(const [name,batch] of Object.entries(JSON.parse(read('checkpoint.json')).batches))
    assert.equal(hash(read(name)),batch.sha256);
const refs=lines('references.jsonl');
const parse=x=>decode(JSON.stringify(x));
const counts=rows=>Object.fromEntries(Object.entries(Object.groupBy(rows,x=>x.finding)).map(([k,v])=>[k,v.length]));
function inspect(x) {
    const e=x.ref.expected;
    const checks=[x.a,x.b].map(batch=>{
        const g=refs.find(y=>y.id===x.id && y.fixture===batch.fixture);
        const details={fixture:batch.fixture,returned:batch.count,required:g?.count,error:batch.reason};
        if(!e || !batch.rows) return details;
        const actual=parse(batch.rows), gold=parse(g.rows);
        if(e.ordering==='ranked' && actual.length>gold.length) {
            assert.equal(e.limitSource,'reference_default');
            details.prefix=compare(e,actual.slice(0,gold.length),gold,parse(g.full))[0];
        }
        if(e.entity==='purchased_item' && !x.p.some(t=>t.$group) && !JSON.stringify(x.p).includes('items.price.val')) {
            // Compare only the visible name/metric pairs with tie multiplicity.
            const pool=parse(g.full);
            for(const [i,r] of actual.entries()) {
                const name=r.itemName??r.name??r.product??r.productName??r.item;
                const value=e.metric==='items[].price' ? r.price??r.itemPrice : r.quantity;
                assert.equal(key(value),key(gold[i].metricValue),x.id);
                const j=pool.findIndex(t=>t.product===name && key(t.metricValue)===key(value));
                assert.ok(j>=0,x.id);
                pool.splice(j,1);
            }
            details.visibleNameAndMetric=true;
        }
        if(e.entity==='trade_entry' && ['amount','transactions.amount'].includes(Object.keys(x.p.find(t=>t.$sort).$sort)[0])) {
            assert.deepEqual(actual.slice(0,gold.length).map(r=>key(r.amount)),gold.map(r=>key(r.metricValue)));
            details.tradeAmountPrefix=true;
        }
        if(e.entity==='purchase' && x.outcome==='indeterminate') {
            const dates=rows=>rows.map(r=>key(r.saleDate)).sort();
            const sales=fixtures[batch.fixture].sales;
            assert.equal(new Set(dates(sales)).size,sales.length);
            assert.ok(actual.every(r=>r.saleDate && !r._id));
            assert.deepEqual(dates(actual),dates(gold));
            details.sameReceiptDates=true;
        }
        if(x.id==='supplies-0095' && x.outcome==='indeterminate') {
            assert.ok(JSON.stringify(x.p).includes('$multiply'));
            const mapped=actual.map(r=>({...r,metricValue:r.totalValue}));
            details.revenueAlias=compare(e,mapped,gold,parse(g.full))[0];
        }
        return details;
    });
    const pipeline=JSON.stringify(x.p || []);
    const group=x.p?.find(t=>t.$group)?.$group;
    const sort=x.p?.find(t=>t.$sort)?.$sort;
    const limit=x.p?.find(t=>t.$limit)?.$limit;
    function classify() {
        if(!e) return x.unresolved?'no approved reply or reference':'no reference';
        if(x.outcome==='agreement') return 'agreement';
        if(checks.every(c=>c.prefix==='agreement')) return 'default length only on observed prefix';
        if(checks.every(c=>c.revenueAlias==='agreement')) return 'revenue alias';
        if(e.entity==='purchase') {
            if(pipeline.includes('$date')) return 'literal date wrapper';
            if(pipeline.includes('$numberDecimal')) return 'literal decimal wrapper';
            if(checks.every(c=>c.sameReceiptDates)) return 'receipt identity omitted';
            assert.ok(pipeline.includes('\"pen\"')); return 'singular item filter';
        }
        if(!x.executed) return 'server error';
        if(pipeline.includes('items.price.val')) return 'price path';
        if(e.entity==='purchased_item') {
            if(!group) return 'item identity unavailable';
            if(e.metric==='items[].quantity') return 'product sum vs item';
            if(group._id===null) return 'scalar vs item';
            return e.limit===1?'grouped extremum vs occurrence':'grouped products vs item list';
        }
        if(e.entity==='film') return 'film score and identity';
        if(e.entity==='trade_entry') return ['amount','transactions.amount'].includes(Object.keys(sort)[0])?
            'trade length and identity':'trade value vs quantity';
        if(e.entity==='asset') return 'asset value vs quantity';
        if(e.entity==='product') {
            assert.equal(Object.keys(sort)[0],e.metric==='units_sold'?'totalRevenue':'totalQuantity');
            return 'revenue vs units';
        }
        throw Error(x.id);
    }
    const finding=classify();
    return {group:x.group,id:x.id,outcome:x.outcome,source:x.source,reply:x.r.clarification.replyMode,
        verifier:x.verifier,metric:e?.metric,limit,sort,finding,checks,sourceFile:x.a.source,pipelineHash:x.a.pipelineHash};
}
const rows=all.map(inspect);
assert.equal(rows.length,375);
const summary={};
for(const [name,group] of Object.entries(Object.groupBy(rows,x=>x.group))) {
    summary[name]={};
    for(const [outcome,subset] of Object.entries(Object.groupBy(group,x=>x.outcome)))
        summary[name][outcome]=counts(subset);
}
for(const x of all) {
    if(x.p) {
        assert.equal(x.a.pipelineHash,hash(JSON.stringify(x.p)));
        assert.equal(x.a.pipelineHash,x.b.pipelineHash);
        assert.equal(x.r.steps.at(-1).collection,x.collection);
    }
}
const main=rows.filter(x=>x.group==='120b C2');
const discordant=main.filter(x=>x.outcome!=='excluded').flatMap(x=>{
    const y=rows.find(t=>t.group==='120b C0b' && t.id===x.id);
    if((x.outcome==='agreement')===(y.outcome==='agreement')) return [];
    return [{id:x.id,before:y.finding,after:x.finding}];
});
const paired=JSON.parse(read('paired.json'))[0].agreement;
assert.deepEqual(discordant.map(r=>r.id).sort(),[...paired.gains,...paired.losses].sort());
const {save}=require('./metrics.cjs');
save('review.jsonl',rows.map(x=>JSON.stringify(x)).join('\n')+'\n');
save('review-summary.json',json({summary,discordant}));
console.log(summary['120b C2'],discordant);
