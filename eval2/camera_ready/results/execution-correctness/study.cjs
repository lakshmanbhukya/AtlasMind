const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const mongo = require('../../../../server/node_modules/mongodb');
const {EJSON} = mongo.BSON;
const fixtures = require('./fixtures.cjs');
const inventory = require('./inventory.json');
const run = path.join(__dirname,'run-001');
const root = path.resolve(__dirname,'../../../..');
const hash = data => createHash('sha256').update(data).digest('hex');
const encode = data => EJSON.stringify(data,{relaxed:false});
const decode = data => EJSON.parse(data,{relaxed:false});
const read = name => fs.readFileSync(path.join(run,name),'utf8');
const write = (name,data) => fs.writeFileSync(path.join(run,name),data,{flag:'wx'});
const json = data => JSON.stringify(data,null,2)+'\n';
const lines = name => read(name).trim().split('\n').map(JSON.parse);
const datasets = {sales:'sample_supplies',transactions:'sample_analytics',movies:'sample_mflix'};
function manifest() {
    const sources = ['fixtures.cjs','protocol.md','inventory.json','../../../../server/src/services/safetyGuard.js'];
    const details = Object.entries(fixtures).map(([id,data]) => ({id,sha256:hash(encode(data)),
        collections:Object.entries(data).map(([name,docs]) => ({name,database:datasets[name],count:docs.length}))}));
    const ids = Object.keys(inventory.questions);
    return json({run:'run-001',protocol:'../protocol.md',seed:null,node:process.version,
        mongo:execFileSync('mongod',['--version'],{encoding:'utf8'}).split(/\r?\n/)[0],
        driver:require('../../../../server/node_modules/mongodb/package.json').version,
        inputs:Object.fromEntries(sources.map(s=>[s,hash(fs.readFileSync(path.resolve(__dirname,s)))])),
        fixtures:details, eligible:ids.filter(id=>inventory.questions[id].approved),
        excluded:ids.filter(id=>!inventory.questions[id].approved), matched:ids.filter(id=>inventory.questions[id].matched)});
}
function verify() {
    execFileSync(process.execPath,[path.join(__dirname,'audit.cjs')],{cwd:root});
    assert.equal(read('manifest.json'),manifest());
}
if (require.main===module) {
    execFileSync(process.execPath,[path.join(__dirname,'audit.cjs')],{cwd:root});
    fs.mkdirSync(run,{recursive:true});
    write('manifest.json',manifest());
    verify();
}
module.exports = {fs,path,assert,mongo,fixtures,inventory,run,root,hash,encode,decode,read,write,json,lines,datasets,verify};
