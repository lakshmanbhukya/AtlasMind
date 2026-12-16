const {assert,fs,path,dir,old,check,save,read,lines,rows,lock,encode,mongo,hash}=require('./io.cjs');
const isolated=require('./isolated.cjs');
const {validatePipeline}=require('../../../../server/src/services/safetyGuard.js');
const samples=require('../execution-correctness/review-data.cjs');
const frozen=JSON.parse(read('inventory.json'));
const names=['C','D'];
const batches=Object.keys(old.inventory.groups).flatMap(g=>names.map(f=>'fixtures/'+g.replace(' ','-')+'-'+f+'.jsonl'));
const raw=x=>JSON.parse(encode(x));
async function references(run){
    const refs=[],controls=[];
    for(const ref of old.lines('references.jsonl').filter(x=>x.fixture==='A')){
        const {id,dataset,collection,expected}=ref;
        const pipeline=mongo.BSON.EJSON.deserialize(expected.pipeline);
        for(const fixture of names){
            const query=p=>run(fixture,dataset,collection,p);
            const result=await query(pipeline);
            assert.ok(result.length,id);
            const full=expected.metric?await query(pipeline.slice(0,-1)):result;
            assert.equal(encode(result),encode(full.slice(0,result.length)));
            const tie=expected.metric?full.filter(r=>String(r.metricValue)===String(result.at(-1).metricValue)):[];
            refs.push({id,fixture,expected,rows:raw(result),full:raw(full),cutoff:raw(tie)});
            async function control(label,p,ok){
                const wrong=await query(p);
                assert.ok(ok(wrong),label);
                controls.push({fixture,id,label,pipeline:raw(p),actual:raw(wrong),target:raw(result)});
            }
            if(fixture==='C'&&id==='analytics-0183'){
                const p=pipeline.slice();
                p[3]={$group:{_id:'$transactions.symbol',metricValue:{$sum:{$toDouble:'$transactions.total'}}}};
                await control('quantity asset0 vs value asset1',p,w=>result[0].symbol==='asset0'&&w[0].symbol==='asset1');
            }
            if(fixture==='C'&&['supplies-0063','analytics-0184'].includes(id)){
                assert.ok(tie.length>1&&String(full[10].metricValue)===String(result[9].metricValue));
                await control('cutoff includes ties beyond ten',pipeline.slice(0,-1).concat({$limit:11}),w=>w.length===11);
            }
            if(fixture==='D'&&id==='supplies-0015')
                await control('line count exceeds receipt count',[{$unwind:'$items'},{$match:{'items.name':'envelopes','items.quantity':8}}],w=>w.length===5&&result.length===3);
            if(fixture==='D'&&id==='supplies-0005')
                await control('inclusive next midnight adds one',[{$match:{saleDate:{$gte:new Date('2015-03-23'),$lte:new Date('2015-03-24')}}}],w=>w.length===result.length+1);
            if(fixture==='D'&&id==='supplies-0009')
                await control('string price misses decimals',[{$match:{'items.price':'19.95'}}],w=>!w.length&&result.length===3);
        }
    }
    assert.equal(refs.length,162);
    assert.equal(controls.length,6);
    const invariant=refs.filter(r=>r.fixture==='C'&&JSON.stringify(r.rows)===JSON.stringify(refs.find(d=>d.id===r.id&&d.fixture==='D').rows)).map(r=>r.id);
    const broken=['supplies-0033','supplies-0035'].filter(id=>!invariant.includes(id));
    assert.equal(broken.length,2);
    save('fixtures/references.jsonl',lines(refs));
    save('fixtures/controls.json',{controls,invariant,broken});
    save('fixtures/validated.json',lock(['../isolated.cjs','../replay.cjs','fixtures/references.jsonl','fixtures/controls.json']));
    console.log({invariant,broken});
}
async function replay(run){
    for(const file of batches){
        const [model,condition,fixture]=path.basename(file,'.jsonl').split('-');
        const group=samples.filter(q=>q.group===model+' '+condition);
        const previous=fs.existsSync(path.join(dir,file))?rows(file):null;
        const data=[];
        for(const {id,p,a,dataset,collection} of group){
            const pipelineHash=p?hash(JSON.stringify(p)):null;
            assert.equal(pipelineHash,frozen.records[[model,condition,id].join('/')].pipelineHash);
            const info={model,condition,id,fixture,pipelineHash,attempt:1};
            if(previous){
                const prior=previous[data.length];
                for(const field of Object.keys(info))assert.equal(info[field],prior[field]);
                data.push(prior);
                continue;
            }
            if(!p){
                assert.equal(a.status,'unresolved');
                data.push({...info,status:'unresolved'});
                continue;
            }
            assert.ok(validatePipeline(structuredClone(p),{targetDatabase:dataset,targetCollection:collection,allowedCollections:[collection]}).safe);
            try{
                const result=await run(fixture,dataset,collection,p);
                data.push({...info,status:'executed',rows:raw(result)});
            }catch(e){
                if(e.name!=='MongoServerError')throw e;
                data.push({...info,status:e.code===50?'timeout':'failed',code:e.code,reason:e.codeName});
            }
        }
        save(file,lines(data));
        save(file+'.sha256',hash(read(file))+'\n');
        console.log(file,data.length);
    }
    save('fixtures/checkpoint.json',lock(batches));
}
check();
if(process.argv.includes('--references'))isolated(references);
else{
    check('fixtures/validated.json');
    if(fs.existsSync(path.join(dir,'fixtures/checkpoint.json')))check('fixtures/checkpoint.json');
    if(process.argv.includes('--write'))isolated(replay);
    else replay(null);
}
