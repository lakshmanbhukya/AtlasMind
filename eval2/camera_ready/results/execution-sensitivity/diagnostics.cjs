const {save,lines,rows,assert,lock}=require('./io.cjs');
const {lineage}=require('./score.cjs');
const phase=require('../semantic/summary.json');
const tally=a=>Object.fromEntries(Object.entries(Object.groupBy(a,x=>x)).map(([k,g])=>[k,g.length]));
function further({text,baseline,ask,gateReason}){
    if(baseline)return true;
    if(gateReason!=='no_vague_term')return false;
    if(/\b(\d+|monthly|annual|yearly|decade|minutes?|imdb|rating|amount|units|quantity|revenue|price|votes|total value)\b/i.test(text))return false;
    if(/\b(count|number|group|distribution)\b/i.test(text)&&/\b(periods?|ranges?|intervals?|bands?)\b/i.test(text))return true;
    if(/\b(stand out|standouts|impact|did .*well|led (the |in )?\w+)\b/i.test(text))return true;
    return ask&&!/\bstrongest \w+[?.!]?$/i.test(text);
}
function gateSummary(a){
    return Object.fromEntries(['baseline','ask','further'].map(k=>[k,Object.fromEntries(['AMB_LEX','AMB_PARA','CLR_AGG','clear'].map(t=>{
        const b=a.filter(r=>(r.ambiguous?r.category:'clear')===t);
        return [t,[b.filter(r=>r[k]).length,b.length]];
    }))]));
}
function trace(p){
    let fields={},sort=null;
    const expr=x=>{
        if(typeof x==='string'&&x.startsWith('$'))return fields[x.slice(1)]||x.slice(1);
        if(x?.$ifNull)return expr(x.$ifNull[0]);
        if(x?.$sum)return 'sum('+expr(x.$sum)+')';
        if(x?.$multiply)return x.$multiply.map(expr).sort().join('*');
        if(x?.$toDouble)return expr(x.$toDouble);
        return '?';
    };
    for(const stage of p){
        const [op,arg]=Object.entries(stage)[0];
        if(op==='$sort')sort=expr('$'+Object.keys(arg)[0]);
        if(['$project','$addFields','$group'].includes(op)){
            const next={};
            for(const [k,v] of Object.entries(arg))next[k]=v===1?expr('$'+k):expr(v);
            fields=op==='$group'?next:{...fields,...next};
        }
    }
    return sort;
}
function checks(e,p){
    const grouped=p.find(s=>s.$group)?.$group;
    const unwind=p.find(s=>s.$unwind)?.$unwind;
    const expected={product:'$items.name',asset:'$transactions.symbol'}[e.entity];
    const source=grouped?._id?.$ifNull?.[0]||grouped?._id;
    const occurrence=['purchased_item','trade_entry'].includes(e.entity);
    const grain=expected?(!grouped?'flag':source===expected?'pass':'abstain'):
        grouped?'flag':occurrence&&!unwind?'flag':!occurrence&&unwind?'flag':'pass';
    const keys=lineage(e,p)?'pass':occurrence&&!unwind?.includeArrayIndex?'flag':
        p.some(s=>s.$project?._id===0)&&!expected&&!JSON.stringify(p).includes('"$_id"')?'flag':'abstain';
    const actual=trace(p);
    const target={gross_sales_revenue:'sum(items.price*items.quantity)',units_sold:'sum(items.quantity)',
        total_traded_quantity:'sum(transactions.amount)'}[e.metric]||e.metric?.replace('[]','');
    const metric=!target?'na':actual===target?'pass':!actual||actual.includes('?')?'abstain':
        /^(sum\()?(items\.|transactions\.|imdb\.)/.test(actual)?'flag':'abstain';
    const limit=p.findLast(s=>s.$limit)?.$limit;
    const count=e.limitSource==='reference_default'?'advisory':!e.limit?'na':!limit?'abstain':limit===e.limit?'pass':'flag';
    const checks={metric,grain,keys,count};
    const values=Object.values(checks);
    return {...checks,combined:values.includes('flag')?'flag':values.includes('abstain')?'abstain':'pass',actual,target,limit};
}
function controls(){
    const e={entity:'purchased_item',identityFields:['saleId','itemIndex'],metric:'items[].price',limit:3,limitSource:'query'};
    const good=[{$unwind:{path:'$items',includeArrayIndex:'itemIndex'}},{$sort:{'items.price':-1}},{$limit:3}];
    const cases={good,metric:[good[0],{$sort:{'items.quantity':-1}},good[2]],
        grain:[good[0],{$group:{_id:'$items.name'}},good[1],good[2]],keys:[{$unwind:'$items'},...good.slice(1)],
        count:[...good.slice(0,2),{$limit:2}],unknown:[good[0]]};
    return Object.entries(cases).map(([fault,p])=>({fault,p,checks:checks(e,p)}));
}
function run(){
    const gate=phase.records.map(r=>({...r,further:further(r)}));
    const dev=gate.filter(r=>r.dataset==='sample_supplies'),evaluation=gate.filter(r=>r.dataset!=='sample_supplies');
    assert.equal(dev.length,105);
    assert.equal(evaluation.length,213);
    assert.equal(evaluation.filter(r=>r.ask&&!r.baseline&&r.category==='AMB_PARA'&&r.ambiguous).length,13);
    assert.equal(evaluation.filter(r=>r.ask&&!r.baseline&&!r.ambiguous).length,1);
    const questions=rows('questions.jsonl');
    const evidence=require('../execution-correctness/review-data.cjs').filter(q=>q.approved).map(q=>{
        const results=questions.filter(r=>r.group===q.group&&r.id===q.id&&r.set==='AB');
        return {group:q.group,id:q.id,verifier:q.verifier,original:q.r.steps.at(-1).diagnostics?.compliance,
            views:Object.fromEntries(results.map(r=>[r.view,r.outcome])),checks:checks(q.ref.expected,q.p)};
    });
    const tables={};
    for(const [group,a] of Object.entries(Object.groupBy(evidence,r=>r.group))){
        tables[group]={};
        for(const v of ['S0','S1','S2','S3']){
            tables[group][v]={};
            for(const status of ['checked','flagged','compliant','unchecked']){
                const b=a.filter(r=>status==='checked'?r.verifier!=='unchecked':r.verifier===status);
                tables[group][v][status]=tally(b.map(r=>r.views[v]));
            }
        }
        tables[group].checks={};
        for(const k of ['metric','grain','keys','count','combined']){
            tables[group].checks[k]={...tally(a.map(r=>r.checks[k])),
                newFlags:a.filter(r=>r.checks[k]==='flag'&&r.verifier!=='flagged').map(r=>r.id)};
        }
    }
    save('gate.jsonl',lines(gate));
    save('verifier.jsonl',lines(evidence));
    const summary={development:gateSummary(dev),evaluation:gateSummary(evaluation),all:gateSummary(gate),tables,controls:controls()};
    save('diagnostics.json',summary);
    console.log(summary.evaluation,tables['120b C2']);
}
module.exports={further,controls,checks};
if(require.main===module)run();
