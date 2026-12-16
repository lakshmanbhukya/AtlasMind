const {rows,read,fs,path,dir,hash,save,lines,lock,assert}=require('./io.cjs');
const crypto=require('node:crypto');
const schema=require('../../../schemas/schemas_snapshot.json');
const intents=new Map(rows('intent.jsonl').map(t=>[t.id,t]));
const samples=require('../execution-correctness/review-data.cjs').filter(q=>q.approved&&q.group.startsWith('120b'));
const keyFile='review/private/key.json';
const keys=fs.existsSync(path.join(dir,keyFile))?JSON.parse(read(keyFile)):
    samples.map(({group,id})=>({group,id,code:crypto.randomBytes(12).toString('hex')})).sort((a,b)=>a.code.localeCompare(b.code));
assert.equal(new Set(keys.map(k=>k.group+k.id)).size,243);
save(keyFile,keys);
const files=[];
for(const {code,group,id} of keys){
    const q=samples.find(s=>s.id===id&&s.group===group);
    const {entity,filters,group:grain,metric,direction,requested,countClass,fields,ties,simulationIntent}=intents.get(id);
    const file='review/packets/'+code+'.json';
    files.push(file);
    const collection=schema[q.dataset].collections.find(c=>c.name===q.collection);
    save(file,{code,question:q.ref.text,target:{entity,filters,grain,metric,direction,requested,countClass,fields,ties,
        interpretation:simulationIntent?.intendedInterpretation},
        collection:q.collection,schema:collection.fields.map(({name,type})=>({name,type})),
        pipeline:q.p??null,outputs:[q.a,q.b].map(({fixture,rows})=>({fixture,rows:rows??null}))});
}
save('review/index.json',lock(files,{packets:files.length,missingPipelines:samples.filter(q=>!q.p).length,
    labels:'pending',keyHash:hash(read(keyFile))}));
