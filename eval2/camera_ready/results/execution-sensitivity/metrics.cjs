const {rows,save,old,assert,check}=require('./io.cjs');
const {rate,prior}=require('../execution-correctness/metrics.cjs');
check();
const all=rows('questions.jsonl'),byKey=new Map(all.map(r=>[[r.set,r.view,r.group,r.id].join('/'),r]));
assert.equal(byKey.size,4500);
const tally=list=>Object.fromEntries(Object.entries(Object.groupBy(list,x=>x)).map(([k,a])=>[k,a.length]));
const sum=a=>a.reduce((s,x)=>s+x,0);
const avg=a=>sum(a)/a.length;
const win=r=>Number(r.outcome==='agreement');
const maybe=r=>Number(r.outcome==='indeterminate'&&r.reasons.includes('mapping'));
const states=['agreement','disagreement','indeterminate','failure','unresolved'];
const metrics={},paired={},transitions=['fixtures,group,id,S0,S1,S2,S3,countChanged,mappingChanged,jointOnly,ABcontradictions'];
const draws=new Map();
function boot(values){
    const n=values.length;
    if(!draws.has(n)){
        let seed=830;
        draws.set(n,Uint16Array.from({length:10000*n},()=>{
            seed=(Math.imul(1664525,seed)+1013904223)>>>0;
            return Math.floor(seed/2**32*n);
        }));
    }
    const ids=draws.get(n),a=new Float64Array(10000);
    for(let j=0;j<a.length;j++){
        for(let i=0;i<n;i++)a[j]+=values[ids[j*n+i]];
        a[j]/=n;
    }
    a.sort();
    const quantile=p=>{
        const x=p*9999,i=Math.floor(x);
        return a[i]+(x-i)*(a[i+1]-a[i]);
    };
    return {delta:avg(values),ci95:[quantile(.025),quantile(.975)]};
}
function describe(a){
    const e=a.filter(r=>r.approved),n=e.length;
    const counts=Object.fromEntries(states.map(s=>{
        const group=e.filter(r=>r.outcome===s);
        return [s,{...rate(group.length,n),reasons:tally(group.flatMap(r=>r.reasons))}];
    }));
    const yes=sum(e.map(win)),det=yes+counts.disagreement.events;
    return {coverage:rate(n,a.length),executed:rate(e.filter(r=>r.executed).length,n),counts,
        determinate:rate(yes,det),possible:[yes,yes+sum(e.map(maybe))],
        strata:Object.fromEntries(Object.entries(Object.groupBy(e,r=>r.ambiguous?r.category:'clear')).map(([k,b])=>[k,rate(sum(b.map(win)),b.length)]))};
}
function contrast(a,b){
    const pairs=a.map((x,i)=>[x,b[i]]).filter(([x])=>x.approved);
    for(const [x,y] of pairs)assert.equal(x.id,y.id);
    const diff=([x,y])=>win(y)-win(x);
    const ids=d=>pairs.filter(p=>diff(p)===d).map(([x])=>x.id);
    const gains=ids(1),losses=ids(-1),n=gains.length+losses.length;
    let term=2**(-n),tail=term;
    for(let i=1;i<=Math.min(gains.length,losses.length);i++){
        term*=(n-i+1)/i;
        tail+=term;
    }
    const family=Object.values(Object.groupBy(pairs,([x])=>x.family));
    const silent=pairs.filter(([x,y])=>x.silent===1&&y.turns>0);
    return {...boot(pairs.map(diff)),n:pairs.length,gains,losses,p:Math.min(1,2*tail),
        familyCount:family.length,equalFamily:avg(family.map(g=>avg(g.map(diff)))),
        possible:[avg(pairs.map(p=>diff(p)-maybe(p[0]))),avg(pairs.map(p=>diff(p)+maybe(p[1])))],
        transitions:tally(pairs.map(([x,y])=>x.outcome+' to '+y.outcome)),
        silentToAsked:{all:a.filter((x,i)=>x.silent===1&&b[i].turns>0).length,eligible:silent.length,
            transitions:tally(silent.map(([x,y])=>x.outcome+' to '+y.outcome))}};
}
const views=['S0','S1','S2','S3'];
const groups=Object.keys(old.inventory.groups);
const get=(set,v,g,id)=>byKey.get([set,v,g,id].join('/'));
for(const set of ['AB','CD','ABCD']){
    for(const g of groups)for(const id of prior.full120b.queryIds){
        if(!get(set,'S0',g,id))continue;
        const outcome=views.map(v=>get(set,v,g,id).outcome);
        const [s,c,m,j]=outcome;
        const lost=views.filter(v=>win(get('AB',v,g,id))&&!win(get(set,v,g,id)));
        transitions.push([set,g,id,...outcome,c!==s,m!==s,c===s&&m===s&&j!==s,lost.join('|')].join(','));
    }
    for(const v of views)for(const [cohort,ids] of [['full',prior.full120b.queryIds],['matched',prior.matchedModels.queryIds]]){
        const key=[set,v,cohort].join('/');
        const data={};
        metrics[key]={};
        paired[key]={};
        for(const g of groups){
            if(cohort==='full'&&g.startsWith('20b'))continue;
            const a=data[g]=ids.map(id=>get(set,v,g,id));
            metrics[key][g]={...describe(a),fromStrict:tally(a.filter(r=>r.approved).map(r=>get(set,'S0',g,r.id).outcome+' to '+r.outcome))};
        }
        for(const model of cohort==='full'?['120b']:['120b','20b']){
            for(const start of ['C0b','C0a'])paired[key][model+' C2-'+start]=contrast(data[model+' '+start],data[model+' C2']);
        }
        if(cohort==='matched')for(const condition of ['C0a','C0b','C2'])
            paired[key][condition+' 20b-120b']=contrast(data['120b '+condition],data['20b '+condition]);
    }
}
metrics.excluded=old.lines('references.jsonl').filter(r=>!r.expected).map(({id,unscoredReason})=>({id,unscoredReason}));
metrics.interactions={};
for(const g of groups){
    const a=all.filter(r=>r.view==='S0'&&r.set==='AB'&&r.group===g);
    const costs=Object.fromEntries(['turns','tokens','responses'].map(k=>[k,sum(a.map(r=>r[k]))]));
    for(const k of ['silent','unnecessary','unresolved']){
        const b=a.filter(r=>r[k]!=null);
        costs[k]=rate(sum(b.map(r=>r[k])),b.length);
    }
    metrics.interactions[g]=costs;
}
paired.costs=Object.fromEntries(['turns','tokens','responses'].map(k=>[k,boot(prior.full120b.queryIds.map(id=>
    get('AB','S0','120b C2',id)[k]-get('AB','S0','120b C0b',id)[k]))]));
save('transitions.csv',transitions.join('\n')+'\n');
save('metrics.json',metrics);
save('paired.json',paired);
for(const key of Object.keys(paired).filter(k=>k.endsWith('full'))){
    const p=paired[key]['120b C2-C0b'];
    console.log(key,p.delta,p.ci95,p.gains.length,p.losses.length,p.p,p.equalFamily,p.possible);
}
