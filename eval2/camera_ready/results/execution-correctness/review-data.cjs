const {inventory,path,root,read,lines}=require('./study.cjs');
const {DatabaseSync}=require('node:sqlite');
const records=new Map();
for(const {files} of Object.values(inventory.groups)) {
    for(const file of files) {
        const db=new DatabaseSync(path.join(root,file.path),{readOnly:true});
        try {
            for(const {record} of db.prepare('SELECT record FROM outcomes').all()) {
                const row=JSON.parse(record);
                records.set(file.path+'#'+row.queryId,row);
            }
        } finally {
            db.close();
        }
    }
}
const batches=Object.keys(JSON.parse(read('checkpoint.json')).batches).flatMap(lines);
const refs=lines('references.jsonl');
module.exports=lines('questions.jsonl').map(q=>{
    const [a,b]=batches.filter(x=>x.model+' '+x.condition===q.group && x.id===q.id);
    const r=records.get(a.source+'#'+q.id);
    return {...q,a,b,r,p:r.steps.at(-1).pipeline,ref:refs.find(x=>x.id===q.id)};
});
