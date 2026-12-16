const {old,assert,rows,save,read,lines,check}=require('./io.cjs');
const {judge}=require('./score.cjs');
const {index}=require('./audit.cjs');
check();
check('fixtures/validated.json');
check('fixtures/checkpoint.json');
const refs=new Map([...old.lines('references.jsonl'),...rows('fixtures/references.jsonl')].filter(r=>r.expected).map(r=>[r.id+r.fixture,r]));
assert.equal(refs.size,324);
const intents=new Map(rows('intent.jsonl').map(r=>[r.id,r]));
const saved=index(old.lines('comparisons.jsonl'));
const extra=index(Object.keys(JSON.parse(read('fixtures/checkpoint.json')).hashes).flatMap(rows));
assert.equal(extra.size,750);
const questions=[],decisions=[];
for(const q of require('../execution-correctness/review-data.cjs')){
    const {group,id,approved,matched,ambiguous,category,p}=q;
    const [model,condition]=group.split(' '),intent=intents.get(id);
    const batch=[q.a,q.b,...['C','D'].map(f=>extra.get([model,condition,id,f].join('/')))];
    const strict={};
    for(const view of ['S0','S1','S2','S3']){
        const evidence=batch.map(r=>{
            const {fixture,status:execution,code}=r;
            const result=judge(refs.get(id+fixture),r,p,intent?.countClass,view);
            if(view==='S0'){
                strict[fixture]=result.status;
                if('AB'.includes(fixture)){
                    const prior=saved.get([model,condition,id,fixture].join('/'));
                    assert.equal(prior.comparison,!approved?'missing_reference':execution!=='executed'?'indeterminate':result.status);
                    if(approved)assert.equal(prior.reason,result.reason);
                }
            }
            const item={model,condition,id,fixture,view,execution,code,before:strict[fixture],...result,
                serialization:[...new Set(JSON.stringify(p||[]).match(/\$(?:date|numberDecimal)"/g)||[])]};
            decisions.push(item);
            return item;
        });
        for(const set of ['AB','CD','ABCD']){
            const subset=evidence.filter(r=>set.includes(r.fixture));
            const outcome=['excluded','disagreement','failure','unresolved','indeterminate','agreement']
                .find(s=>subset.some(r=>r.status===s));
            questions.push({group,id,view,set,approved,matched,ambiguous,category,family:intent?.family,
                outcome,reasons:[...new Set(subset.map(r=>r.reason))],executed:subset.every(r=>r.execution==='executed'),
                verifier:q.verifier,silent:q.silentAssumption,turns:q.turns,unresolved:q.unresolved,
                unnecessary:q.unnecessaryQuestion,tokens:q.totalTokens,responses:q.responses});
        }
    }
}
assert.equal(decisions.length,6000);
assert.equal(questions.length,4500);
save('decisions.jsonl',lines(decisions));
save('questions.jsonl',lines(questions));
for(const set of ['AB','CD','ABCD'])for(const view of ['S0','S1','S2','S3']){
    const a=questions.filter(r=>r.set===set&&r.view===view&&r.approved);
    console.log(set,view,...Object.values(Object.groupBy(a,r=>r.group)).map(b=>b.filter(x=>x.outcome==='agreement').length));
}
