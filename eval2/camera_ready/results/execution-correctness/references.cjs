const {fs,path,root,assert,verify,inventory,fixtures,encode,mongo,write,hash,json,read} = require('./study.cjs');
const isolated = require('./isolated.cjs');
const {getReference} = require('../../score.js');
verify();
const questions = fs.readFileSync(path.join(root,'eval2/camera_ready/benchmark/queries.jsonl'),'utf8')
    .trim().split('\n').map(JSON.parse);
isolated(async aggregate => {
    const output = [], invariant = [];
    for (const {id,text} of questions) {
        const {expected,simulationIntent,unscoredReason} = getReference(id);
        const base = {id,...inventory.questions[id],text,intent:simulationIntent,expected};
        if (!expected) {
            output.push({...base,status:'excluded',unscoredReason});
            continue;
        }
        const signatures = [];
        for (const fixture of Object.keys(fixtures)) {
            const pipeline = mongo.BSON.EJSON.deserialize(expected.pipeline);
            const run = stages => aggregate(fixture,base.dataset,base.collection,stages);
            const rows = await run(pipeline);
            assert.ok(rows.length,id);
            let full;
            if (expected.ordering==='ranked') {
                assert.equal(pipeline.at(-1).$limit,expected.limit);
                full = await run(pipeline.slice(0,-1));
                assert.equal(encode(full.slice(0,expected.limit)),encode(rows));
            }
            signatures.push(encode(rows));
            output.push({...base,fixture,status:'executed',count:rows.length,
                rows:JSON.parse(encode(rows)),full:full && JSON.parse(encode(full))});
        }
        if (signatures[0]===signatures[1]) invariant.push(id);
    }
    assert.equal(output.length,181);
    const data = output.map(r=>JSON.stringify(r)).join('\n')+'\n';
    write('references.jsonl',data);
    assert.equal(read('references.jsonl'),data);
    write('reference-check.json',json({sha256:hash(data),invariant}));
    console.log('Reference records',output.length,'invariant',invariant);
}).catch(e=>{console.error(e.name,e.message,e.code);process.exitCode=1});
