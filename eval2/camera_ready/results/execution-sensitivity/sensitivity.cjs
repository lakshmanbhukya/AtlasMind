// Supplemental checks after inspecting the frozen view tables. No decisions change.
const {rows,save,assert}=require('./io.cjs');
const questions=rows('questions.jsonl');
const intents=new Map(rows('intent.jsonl').map(r=>[r.id,r]));
const summarize=xs=>Object.fromEntries(Object.entries(Object.groupBy(xs,x=>x)).map(([k,a])=>[k,a.length]));
function wording(text){
    return text.toLowerCase().replace(/^(show me|show|which|list|identify|what are|what is|return|find|give me|tell me which|retrieve) /,'')
        .replace(/\b(assets?|products?|items?|films?|transactions?|trades?|purchases?)\b/g,'entity')
        .replace(/\b(\d+|three)\b/g,'N').replace(/\b(the|overall|me)\b/g,'').replace(/[.?]/g,'').replace(/\s+/g,' ').trim();
}
const families=Object.groupBy([...intents.values()],r=>wording(r.text));
const results={};
for(const set of ['AB','CD','ABCD']){
    const a=questions.filter(r=>r.set===set&&r.approved);
    const lookup=new Map(a.map(r=>[r.group+r.id+r.view,r]));
    const get=(r,v)=>lookup.get(r.group+r.id+v);
    for(const view of ['S0','S1','S2','S3']){
        const groups={};
        for(const [group,list] of Object.entries(Object.groupBy(a.filter(x=>x.view===view),r=>r.group))){
            function bounds(b){
                const certain=b.filter(r=>r.outcome==='agreement').length;
                const unknown=b.filter(r=>r.outcome==='indeterminate'&&r.reasons.includes('mapping')&&
                    get(r,['S0','S2'].includes(view)?'S2':'S3').outcome!=='disagreement');
                return [certain,certain+unknown.length];
            }
            groups[group]={all:bounds(list),matched:bounds(list.filter(r=>r.matched)),
                changes:summarize(list.map(r=>{
                    const success=v=>get(r,v).outcome==='agreement';
                    if(success('S0'))return 'strict';
                    if(!success(view))return 'non-success';
                    if(success('S1')&&success('S2'))return 'both alone';
                    return success('S1')?'count only':success('S2')?'mapping only':'joint only';
                }))};
        }
        const contrasts={};
        for(const model of ['120b','20b']){
            const before=groups[model+' C0b'].all,after=groups[model+' C2'].all;
            const n=model==='120b'?81:25;
            contrasts[model]=[(after[0]-before[1])/n,(after[1]-before[0])/n];
        }
        const deltas=Object.values(families).map(b=>b.reduce((s,r)=>{
            const yes=c=>Number(lookup.get('120b '+c+r.id+view).outcome==='agreement');
            return s+yes('C2')-yes('C0b');
        },0)/b.length);
        results[set+'/'+view]={groups,contrasts,equalWording:deltas.reduce((s,x)=>s+x,0)/deltas.length};
    }
}
save('sensitivity.json',{families:Object.fromEntries(Object.entries(families).map(([k,b])=>[k,b.map(r=>r.id)])),results});
console.log(Object.keys(families).length);
for(const [k,r] of Object.entries(results))console.log(k,r.equalWording,r.contrasts['120b']);
