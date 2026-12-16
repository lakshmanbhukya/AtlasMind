const {assert,lines,read,json} = require('./study.cjs');
const {save,prior,sum,rate} = require('./metrics.cjs');
const questions=lines('questions.jsonl');
const get=(group,ids)=>{
    const map=new Map(questions.filter(r=>r.group===group).map(r=>[r.id,r]));
    return ids.map(id=>map.get(id));
};
function bootstrap(deltas) {
    let state=830;
    const draws=new Float64Array(10000);
    for(let j=0;j<draws.length;j++) {
        let total=0;
        for(let i=0;i<deltas.length;i++) {
            state=(Math.imul(1664525,state)+1013904223)>>>0;
            total+=deltas[Math.floor(state/2**32*deltas.length)];
        }
        draws[j]=total/deltas.length;
    }
    draws.sort();
    const q=p=>{
        const x=p*(draws.length-1), i=Math.floor(x);
        return draws[i]+(x-i)*(draws[i+1]-draws[i]);
    };
    return {n:deltas.length,delta:sum(deltas)/deltas.length,ci95:[q(.025),q(.975)]};
}
function exact(gains,losses) {
    const n=gains+losses;
    let term=2**(-n), tail=term;
    for(let i=1;i<=Math.min(gains,losses);i++) {
        term*=(n-i+1)/i;
        tail+=term;
    }
    return Math.min(1,2*tail);
}
function agreement(pairs) {
    const n=pairs.length;
    if(!n) return null;
    const gains=[],losses=[],transition={};
    const deltas=pairs.map(([a,b])=>{
        const key=a.outcome+' to '+b.outcome;
        transition[key]=(transition[key]||0)+1;
        if(b.success>a.success) gains.push(a.id);
        if(b.success<a.success) losses.push(a.id);
        return 100*(b.success-a.success);
    });
    return {before:rate(sum(pairs.map(p=>p[0].success)),n),after:rate(sum(pairs.map(p=>p[1].success)),n),
        ...bootstrap(deltas),gains,losses,transition,p:exact(gains.length,losses.length),sparse:n<10};
}
function contrast(before,after,ids,primary=false) {
    const a=get(before,ids), b=get(after,ids);
    const all=a.map((r,i)=>{
        assert.equal(r.id,b[i].id);
        assert.equal(r.approved,b[i].approved);
        return [r,b[i]];
    });
    const eligible=all.filter(([r])=>r.approved);
    const costs=pairs=>Object.fromEntries(['turns','totalTokens','responses'].map(k=>[k,
        bootstrap(pairs.map(([x,y])=>y[k]-x[k]))]));
    const strata={};
    for(const [label,fn] of Object.entries({human:r=>r.ambiguous?r.category:'clear',database:r=>r.dataset})) {
        strata[label]=Object.fromEntries(Object.entries(Object.groupBy(eligible,([r])=>fn(r)))
            .map(([k,v])=>[k,agreement(v)]));
    }
    const resolved=all.filter(([x,y])=>x.silentAssumption===1 && y.silentAssumption===0);
    return {before,after,primary,agreement:agreement(eligible),costs:costs(all),eligibleCosts:costs(eligible),
        strata,silentToAsked:{n:resolved.length,eligible:agreement(resolved.filter(([x])=>x.approved))}};
}
function run() {
    const results=[];
    for(const [cohort,models,ids] of [['full',['120b'],prior.full120b.queryIds],
        ['matched',['120b','20b'],prior.matchedModels.queryIds]]) {
        for(const model of models) for(const [a,b] of [['C0b','C2'],['C0a','C0b'],['C0a','C2']])
            results.push({cohort,...contrast(model+' '+a,model+' '+b,ids,cohort==='full' && a==='C0b')});
        if(cohort==='matched') for(const c of ['C0a','C0b','C2'])
            results.push({cohort,...contrast('120b '+c,'20b '+c,ids)});
    }
    const metrics=JSON.parse(read('metrics.json'));
    for(const r of results) {
        for(const side of ['before','after'])
            assert.deepEqual(r.agreement[side],metrics[r.cohort][r[side]].metrics.agreement);
    }
    return results;
}
if(require.main===module) {
    const results=run();
    save('paired.json',json(results));
    const p=results[0];
    console.log(p.agreement,p.costs,p.silentToAsked);
}
module.exports={bootstrap,exact,run};
