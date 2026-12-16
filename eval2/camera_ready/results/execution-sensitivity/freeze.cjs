const {fs,lines,save,lock,hash,encode,assert,read}=require('./io.cjs');
const fixtures=require('./fixtures.cjs');
const input=name=>fs.readFileSync(__dirname+'/../../benchmark/'+name+'.jsonl','utf8').trim().split('\n').map(JSON.parse);
const qs=new Map(input('queries').map(q=>[q.id,q]));
const intents=input('reference_manifest').filter(r=>r.expected).map(({id,expected:e,simulationIntent})=>{
    const {text,dataset}=qs.get(id);
    const countClass=e.ordering==='unordered'?'exhaustive':e.limitSource==='reference_default'?'unspecified':
        /\b(\d+|three)\b/i.test(text)?'explicit':'implied';
    const family=[e.entity,e.metric||Object.keys(e.filters).sort().join('+'),e.direction,countClass].join('/');
    return {id,dataset,text,simulationIntent,replyEffect:simulationIntent?'specifies criterion, confirms approved target':'no target change',
        entity:e.entity,group:e.pipeline.find(s=>s.$group)?.$group._id||e.identityFields,
        filters:e.pipeline.filter(s=>s.$match).map(s=>s.$match),metric:e.metric||null,direction:e.direction||null,
        fields:e.identityFields.concat(e.metric?['metricValue']:[]),ties:e.metric?'full cutoff without reuse':'multiset',
        countClass,requested:['explicit','implied'].includes(countClass)?e.limit:null,source:e.limitSource||'membership',
        referenceLimit:e.limit??null,support:text,family};
});
assert.equal(intents.length,81);
const totals=k=>Object.fromEntries(Object.entries(Object.groupBy(intents,r=>r[k])).map(([x,a])=>[x,a.length]));
assert.deepEqual(totals('countClass'),{unspecified:37,implied:15,explicit:15,exhaustive:14});
save('intent.jsonl',lines(intents));
for(const [name,data] of Object.entries(fixtures))save('fixtures/'+name+'.json',encode(data)+'\n');
const audit=JSON.parse(read('strict-audit.json'));
assert.ok(audit.passed&&audit.inventoryHash===hash(read('inventory.json')));
save('manifest.json',lock(['../freeze.cjs','../io.cjs','../fixtures.cjs','../score.cjs','../audit.cjs',
    'inventory.json','strict-audit.json','intent.jsonl','protocol.md','aliases.json','review/rubric.md',
    'fixtures/C.json','fixtures/D.json','../../execution-correctness/isolated.cjs',
    '../../execution-correctness/review-data.cjs','../../execution-correctness/run-001/questions.jsonl'],
    {version:1,postHoc:true,seed:null,bootstrapSeed:830,counts:totals('countClass'),datasets:totals('dataset'),families:totals('family')}));
