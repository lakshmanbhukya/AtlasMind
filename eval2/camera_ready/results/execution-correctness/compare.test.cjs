const test = require('node:test');
const {assert,mongo,lines,decode} = require('./study.cjs');
const {compare,key,score} = require('./compare.cjs');
const membership = {identityFields:['_id'],ordering:'unordered'};
const ranking = {identityFields:['product'],ordering:'ranked',metric:'gross_sales_revenue'};
const rows = [{product:'a',metricValue:9},{product:'b',metricValue:8},{product:'c',metricValue:8}];
const check = (want,...args) => assert.equal(compare(...args)[0],want);
test('membership preserves duplicates but ignores document key order',()=>{
    const a = {_id:{x:[1,2],y:true}}, b = {_id:3};
    check('agreement',membership,[b,a,a],[a,b,{_id:{y:true,x:[1,2]}}]);
    check('disagreement',membership,[b,b,a],[a,a,b]);
    check('disagreement',membership,[a],[{_id:{x:[2,1],y:true}}]);
});
test('typed BSON dates, IDs, exact decimals and large integers',()=>{
    const id = new mongo.ObjectId();
    assert.notEqual(key(id),key(id.toHexString()));
    assert.notEqual(key(new Date(1)),key(1));
    assert.equal(key(new Date(1)),key(new Date(1)));
    assert.notEqual(key(new Date(1)),key(new Date(2)));
    assert.equal(key(mongo.Decimal128.fromString('9.00')),key(9));
    assert.notEqual(key(mongo.Long.fromString('9007199254740993')),key(9007199254740992));
    assert.notEqual(key(mongo.Decimal128.fromString('9.000000000000001')),key(9));
});
test('ties allow reorder and boundary substitution without reuse',()=>{
    const [a,b,c] = rows;
    check('agreement',ranking,[a,c,b],rows);
    check('agreement',ranking,[a,c],[a,b],rows);
    check('disagreement',ranking,[a,b,b],rows);
    check('disagreement',ranking,[b,a,c],rows);
    check('disagreement',ranking,[a,{...b,product:'d'}],[a,b],rows);
});
test('equivalent projection aliases, conflicts and empty matches',()=>{
    check('agreement',ranking,[{items:{name:'a'},totalRevenue:9}],rows.slice(0,1));
    check('indeterminate',ranking,[{name:'a',item:'z',revenue:9}],rows.slice(0,1));
    check('indeterminate',membership,[],[]);
    check('disagreement',membership,[],[{_id:1}]);
});
test('wrong grain and missing occurrence identity',()=>{
    check('disagreement',ranking,[rows[0]],rows);
    const item = {identityFields:['saleId','itemIndex'],ordering:'ranked',metric:'items[].price'};
    const gold = [{saleId:2,itemIndex:1,metricValue:3}];
    check('indeterminate',item,[{_id:2,price:3}],gold);
    check('disagreement',item,[{_id:2,itemIndex:0,price:3}],gold);
});
test('all actual reference self-comparisons and reversed distinct rankings',()=>{
    const parse = r=>decode(JSON.stringify(r));
    for (const r of lines('references.jsonl').filter(r=>r.expected)) {
        const gold = parse(r.rows);
        check('agreement',r.expected,gold,gold,r.full && parse(r.full));
        if (r.full && key(gold[0].metricValue)!==key(gold.at(-1).metricValue))
            check('disagreement',r.expected,[...gold].reverse(),gold,parse(r.full));
    }
});
test('checkpoint reconciliation and deterministic comparison',()=>{
    assert.equal(score(),score());
});
test('live MongoDB equivalent rewrite and incorrect aggregation grain',async()=>{
    const isolated = require('./isolated.cjs');
    const refs = lines('references.jsonl');
    await isolated(async aggregate=>{
        for (const fixture of ['A','B']) {
            const ref = refs.find(r=>r.id==='supplies-0063' && r.fixture===fixture);
            const run = pipeline=>aggregate(fixture,'sample_supplies','sales',pipeline);
            const gold = decode(JSON.stringify(ref.rows));
            const full = decode(JSON.stringify(ref.full));
            const pipeline = [
                {$unwind:'$items'},
                {$project:{name:'$items.name',line:{$multiply:['$items.quantity','$items.price']}}},
                {$group:{_id:'$name',revenue:{$sum:'$line'}}},
                {$sort:{revenue:-1,_id:1}},{$limit:10}
            ];
            check('agreement',ref.expected,await run(pipeline),gold,full);
            pipeline[2].$group._id='$_id';
            check('disagreement',ref.expected,await run(pipeline),gold,full);
        }
    });
});
