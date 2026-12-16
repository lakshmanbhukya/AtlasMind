const {DatabaseSync} = require('node:sqlite');
const {fs,path,root,run,assert,verify,inventory,fixtures,encode,write,hash,json,read,lines} = require('./study.cjs');
const {validatePipeline} = require('../../../../server/src/services/safetyGuard.js');
const isolated = require('./isolated.cjs');
verify();
assert.equal(hash(read('references.jsonl')),JSON.parse(read('reference-check.json')).sha256);
assert.ok(read('reference-review.md').length);

fs.mkdirSync(path.join(run,'batches'),{recursive:true});
const resume = 'node eval2/camera_ready/results/execution-correctness/replay.cjs';
const checkpoint = path.join(run,'checkpoint.json');
const manifest = hash(read('manifest.json'));
const previous = fs.existsSync(checkpoint) ? JSON.parse(read('checkpoint.json')) : {manifest,batches:{}};
assert.equal(previous.manifest,manifest);
const batches = {...previous.batches};
const key = r => [r.model,r.condition,r.id,r.fixture].join('/');
async function attempt(base,last,aggregate) {
    if (base.outcome==='clarification_unresolved') return {status:'unresolved'};
    if (!last?.pipeline) return {status:'missing'};
    if (!Array.isArray(last.pipeline) || !last.pipeline.length) return {status:'invalid'};
    const {dataset,collection} = inventory.questions[base.id];
    const check = validatePipeline(structuredClone(last.pipeline),{
        targetDatabase:dataset,targetCollection:last.collection,allowedCollections:[collection]});
    if (!check.safe || last.collection!==collection) return {status:'rejected',reason:check.reason};
    try {
        const rows = await aggregate(base.fixture,dataset,collection,last.pipeline);
        return {status:'executed',count:rows.length,rows:JSON.parse(encode(rows))};
    } catch (error) {
        if (error.name!=='MongoServerError') throw error;
        return {status:error.code===50?'timeout':'failed',code:error.code,reason:error.codeName};
    }
}
isolated(async aggregate => {
    for (const [group,{files}] of Object.entries(inventory.groups)) {
        const [model,condition] = group.split(' ');
        for (const fixture of Object.keys(fixtures)) {
            const name = 'batches/'+[model,condition,fixture].join('-')+'.jsonl';
            const expected = files.flatMap(f=>f.ids.map(id=>key({model,condition,id,fixture})));
            if (previous.batches[name]) assert.equal(hash(read(name)),previous.batches[name].sha256);
            if (!fs.existsSync(path.join(run,name))) {
                const records = [];
                for (const file of files) {
                    const db = new DatabaseSync(path.join(root,file.path),{readOnly:true});
                    const query = db.prepare('SELECT record FROM outcomes WHERE query_id=?');
                    for (const id of file.ids) {
                        const {steps,outcome} = JSON.parse(query.get(id).record);
                        const last = steps.at(-1);
                        const base = {model,condition,id,fixture,attempt:1,outcome,source:file.path,
                            pipelineHash:last.pipeline && hash(JSON.stringify(last.pipeline))};
                        records.push({...base,...await attempt(base,last,aggregate)});
                    }
                    db.close();
                }
                write(name,records.map(row=>JSON.stringify(row)).join('\n')+'\n');
            }
            const rows = lines(name);
            assert.deepEqual(rows.map(key),expected);
            for (const r of rows) {
                assert.ok(r.status);
                if (r.status==='executed') assert.equal(r.count,r.rows.length);
            }
            batches[name] = {sha256:hash(read(name)),keys:expected};
            const next = checkpoint+'.next';
            fs.writeFileSync(next,json({manifest,resume,batches}));
            fs.renameSync(next,checkpoint);
        }
    }
    const keys = Object.values(batches).flatMap(b=>b.keys);
    assert.equal(new Set(keys).size,750);
    const all = Object.keys(batches).flatMap(lines);
    console.log(Object.fromEntries(Object.entries(Object.groupBy(all,r=>r.status)).map(([k,v])=>[k,v.length])));
}).catch(e=>{console.error(e.name,e.message,e.code);process.exitCode=1});
