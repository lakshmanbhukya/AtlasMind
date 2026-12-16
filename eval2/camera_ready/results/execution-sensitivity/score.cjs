const {decode}=require('./io.cjs');
const {compare,key}=require('../execution-correctness/compare.cjs');
const aliases=require('./run-001/aliases.json');
const typed=a=>decode(JSON.stringify(a));
const numeric=x=>JSON.parse(key(x))[0]==='number';
const get=(r,p)=>p.split('.').reduce((v,k)=>v?.[k],r);
const origins={product:'items.name',symbol:'transactions.symbol',saleId:'_id',bucketId:'_id',
    movieId:'_id',_id:'_id',itemIndex:'#items',tradeIndex:'#transactions'};
const arrays={product:'items',asset:'transactions',purchased_item:'items',trade_entry:'transactions'};

// Track only lossless field copies. Expressions and unsupported stages lose provenance.
function lineage(e,pipeline){
    let fields={},open=true,group=null,array=null;
    const origin=p=>Object.hasOwn(fields,p)?fields[p]:open?p:null;
    const source=v=>typeof v==='string'&&/^\$[^$]/.test(v)?origin(v.slice(1)):null;
    for(const stage of pipeline){
        const [op,v]=Object.entries(stage)[0];
        if(op==='$unwind'){
            if(array||group)return null;
            array=source(v.path||v);
            if(!array)return null;
            if(v.includeArrayIndex)fields[v.includeArrayIndex]='#'+array;
        }else if(op==='$group'){
            if(group)return null;
            group=source(v._id)||'?';
            fields={_id:group};
            open=false;
        }else if(op==='$project'||op==='$addFields'){
            if(Object.keys(v).some(k=>k.includes('.')))return null;
            const include=op==='$project'&&Object.values(v).some(x=>x!==0&&x!==false);
            const next=include?{_id:origin('_id')}:{...fields};
            for(const [k,x] of Object.entries(v)){
                next[k]=op==='$project'&&(x===1||x===true)?origin(k):source(x);
            }
            if(include)open=false;
            fields=next;
        }else if(op==='$sort')continue;
        else if(!['$match','$limit'].includes(op))return null;
    }
    const target={product:'items.name',asset:'transactions.symbol'}[e.entity]||null;
    if(group!==target||array!==(arrays[e.entity]||null))return null;
    const paths={};
    for(const k of e.identityFields){
        paths[k]=[...new Set([...Object.keys(fields),origins[k]])].filter(p=>origin(p)===origins[k]&&!p.startsWith('#'));
        if(!paths[k].length)return null;
    }
    return paths;
}
function resolve(row,name,alias,extra=[]){
    const candidates=Object.hasOwn(row,name)?[row[name]]:(aliases[alias]||[]).map(p=>get(row,p));
    const values=candidates.concat(extra.map(p=>get(row,p))).filter(v=>v!==undefined);
    return new Set(values.map(key)).size===1?values[0]:undefined;
}
function assess(e,actual,gold,full,paths){
    if(actual.length!==gold.length||!gold.length)return compare(e,actual,gold,full);
    const ranked=e.ordering==='ranked',pool=full.slice();
    let unknown=false;
    for(const [i,row] of actual.entries()){
        const ids=e.identityFields.map(k=>[k,resolve(row,k,k,paths?.[k])]);
        const metric=ranked?resolve(row,'metricValue',e.metric):null;
        if(ranked&&numeric(metric)&&key(metric)!==key(gold[i].metricValue))return ['disagreement','metric_or_order'];
        const index=pool.findIndex(r=>ids.every(([k,x])=>x==null||key(x)===key(r[k]))&&
            (!ranked||key(r.metricValue)===key(gold[i].metricValue)));
        if(index<0)return ['disagreement','identity_or_multiplicity'];
        if(ids.some(([,x])=>x==null)||(ranked&&!numeric(metric)))unknown=true;
        else pool.splice(index,1);
    }
    return unknown?['indeterminate','mapping']:['agreement',ranked?'ranked':'membership'];
}
function judge(ref,batch,pipeline,countClass,view){
    if(!ref)return {status:'excluded',reason:'missing_reference'};
    if(batch.status!=='executed')return {status:batch.status==='unresolved'?'unresolved':'failure',reason:batch.status};
    const e=ref.expected,gold=typed(ref.rows),full=ref.full?typed(ref.full):gold,actual=typed(batch.rows);
    const k=gold.length,extra=Math.max(0,actual.length-k);
    const prefix=['S1','S3'].includes(view)&&countClass==='unspecified'&&k<=10&&extra>0;
    const paths=['S2','S3'].includes(view)?lineage(e,pipeline):null;
    const [status,reason]=view==='S0'?compare(e,actual,gold,full):
        assess(e,prefix?actual.slice(0,k):actual,gold,full,paths);
    const tail=prefix?assess(e,actual,full.slice(0,actual.length),full,paths):null;
    return {status,reason,k,returned:actual.length,extra,prefix,paths,tail};
}
module.exports={judge,lineage,assess};

