const {encode,decode,assert,read,write,lines,hash,inventory} = require('./study.cjs');
const aliases = {
    product:['name','_id','item','itemName','items.name'], symbol:['_id','transactions.symbol'],
    bucketId:['_id'], movieId:['_id'], saleId:['_id'],
    gross_sales_revenue:['revenue','totalRevenue','totalSales','grossRevenue'],
    units_sold:['unitsSold','totalUnits','totalQuantity','quantitySold'],
    total_traded_quantity:['totalAmount','totalQuantity'],
    'items[].price':['price','items.price'], 'items[].quantity':['quantity','items.quantity'],
    'transactions[].amount':['amount','transactions.amount'], 'imdb.rating':['rating','imdb.rating']
};
function numberKey(n) {
    if (!['bigint','number'].includes(typeof n) &&
        !['Int32','Long','Double','Decimal128'].includes(n?._bsontype)) return null;
    const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(n));
    if (!match) return null;
    const [,sign,whole,fraction='',exp=0] = match;
    const digits = (whole+fraction).replace(/^0+/,'');
    if (!digits) return '0';
    const coefficient = digits.replace(/0+$/,'');
    return sign+coefficient+'e'+(Number(exp)-fraction.length+digits.length-coefficient.length);
}
function canonical(value) {
    const number = numberKey(value);
    if (number!==null) return ['number',number];
    if (value instanceof Date) return ['date',value.getTime()];
    if (value?._bsontype) return ['bson',encode(value)];
    if (Array.isArray(value)) return ['array',value.map(canonical)];
    if (value && typeof value==='object') return ['document',Object.keys(value).sort().map(k=>[k,canonical(value[k])])];
    return [typeof value,value];
}
const key = value => JSON.stringify(canonical(value));
function field(row,name,alias=name) {
    if (Object.hasOwn(row,name)) return row[name];
    const found = (aliases[alias] || []).map(p=>p.split('.').reduce((v,k)=>v?.[k],row))
        .filter(v=>v!==undefined);
    return new Set(found.map(key)).size===1 ? found[0] : undefined;
}
function compare(expected,actual,gold,full=gold) {
    if (actual.length!==gold.length) return ['disagreement','cardinality'];
    if (!gold.length) return ['indeterminate','empty'];
    const ranked = expected.ordering==='ranked';
    const pool = new Map();
    const pair = (identity,metric) => JSON.stringify([key(identity),metric]);
    for (const row of full) {
        const identity = expected.identityFields.map(k=>row[k]);
        const metric = ranked ? numberKey(row.metricValue) : null;
        assert.ok(identity.every(v=>v!=null) && (!ranked || metric!==null));
        const id = pair(identity,metric);
        pool.set(id,(pool.get(id)||0)+1);
    }
    let unknown = false;
    for (const [i,row] of actual.entries()) {
        const identity = expected.identityFields.map(k=>field(row,k));
        const metric = ranked ? numberKey(field(row,'metricValue',expected.metric)) : null;
        if (identity.some(v=>v==null) || (ranked && metric===null)) {
            unknown = true;
            continue;
        }
        if (ranked && metric!==numberKey(gold[i].metricValue)) return ['disagreement','metric_or_order'];
        const id = pair(identity,metric);
        if (!pool.get(id)) return ['disagreement','identity_or_multiplicity'];
        pool.set(id,pool.get(id)-1);
    }
    return unknown ? ['indeterminate','mapping'] : ['agreement',ranked?'ranked':'membership'];
}
function score() {
    const checkpoint = JSON.parse(read('checkpoint.json'));
    assert.equal(checkpoint.manifest,hash(read('manifest.json')));
    assert.equal(hash(read('references.jsonl')),JSON.parse(read('reference-check.json')).sha256);
    const refs = new Map(lines('references.jsonl').filter(r=>r.expected).map(r=>[r.id+r.fixture,r]));
    assert.equal(refs.size,162);
    const parse = rows => decode(JSON.stringify(rows));
    const seen = new Set(), results = [];
    for (const [name,batch] of Object.entries(checkpoint.batches)) {
        assert.equal(hash(read(name)),batch.sha256);
        const rows = lines(name);
        assert.deepEqual(rows.map(r=>[r.model,r.condition,r.id,r.fixture].join('/')),batch.keys);
        for (const r of rows) {
            const {model,condition,id,fixture,status} = r;
            const k = [model,condition,id,fixture].join('/');
            assert.ok(!seen.has(k));
            seen.add(k);
            const ref = refs.get(id+fixture);
            assert.equal(!!ref,inventory.questions[id].approved);
            const [comparison,reason] = !ref ? ['missing_reference','excluded'] :
                status!=='executed' ? ['indeterminate',status] :
                compare(ref.expected,parse(r.rows),parse(ref.rows),ref.full && parse(ref.full));
            results.push({model,condition,id,fixture,status,comparison,reason});
        }
    }
    assert.equal(seen.size,750);
    return results.map(r=>JSON.stringify(r)).join('\n')+'\n';
}
if (require.main===module) {
    const results = score();
    if (process.argv.includes('--write')) write('comparisons.jsonl',results);
    assert.equal(read('comparisons.jsonl'),results);
    console.log('Verified 750 fixture comparisons');
}
module.exports = {compare,key,score};
