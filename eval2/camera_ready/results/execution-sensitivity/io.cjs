const old=require('../execution-correctness/study.cjs');
const {fs,path,hash,json,assert}=old;
const dir=path.join(__dirname,'run-001');
const read=n=>fs.readFileSync(path.join(dir,n),'utf8');
const rows=n=>read(n).trim().split('\n').map(JSON.parse);
const lines=a=>a.map(x=>JSON.stringify(x)).join('\n')+'\n';
function save(n,data){
    const file=path.join(dir,n);
    const content=typeof data==='string'?data:json(data);
    if(process.argv.includes('--write')&&!fs.existsSync(file)){
        fs.mkdirSync(path.dirname(file),{recursive:true});
        fs.writeFileSync(file,content,{flag:'wx'});
    }
    assert.ok(read(n)===content,'Mismatch '+n);
}
function check(name='manifest.json'){
    for(const [file,digest] of Object.entries(JSON.parse(read(name)).hashes))
        assert.equal(hash(fs.readFileSync(path.resolve(dir,file))),digest,file);
}
function lock(files,extra={}){
    return {...extra,hashes:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(path.resolve(dir,f)))]))};
}
module.exports={...old,old,dir,read,rows,lines,save,check,lock};
