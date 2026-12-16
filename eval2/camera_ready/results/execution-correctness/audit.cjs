const fs = require('node:fs');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const root = 'eval2/camera_ready/';
const inputs = {};
function read(path, expected) {
    const data = fs.readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
    const hash = require('node:crypto').createHash('sha256').update(data).digest('hex');
    if (expected) assert.equal(hash, expected, path);
    inputs[path] = hash;
    return data;
}
const freeze = JSON.parse(read(root + 'protocol-freeze-v1.json'));
const summary = JSON.parse(read(root + 'results/analysis/summary.json'));
function rows(path, hash = freeze.fingerprints[path]) {
    return read(path, hash).trim().split('\n').map(line => JSON.parse(line));
}
const queries = rows(root + 'benchmark/queries.jsonl');
const refs = rows(root + 'benchmark/reference_manifest.jsonl');
const small = freeze.scoredInputs['openai/gpt-oss-20b'];
const subset = rows(small.path, small.sha256);
read('eval2/schemas/schemas_snapshot.json', freeze.fingerprints['eval2/schemas/schemas_snapshot.json']);
read(root + 'benchmark/verify_references.mongo.js');
read(root + 'score.js');
for (const [list, size] of [[queries,100],[refs,100],[subset,25]]) {
    assert.equal(list.length, size);
    assert.equal(new Set(list.map(q => q.id)).size, size);
}
const questions = {};
for (const q of queries) {
    const ref = refs.find(r => r.id === q.id);
    assert.equal(ref.humanAmbiguous, q.humanAmbiguous);
    assert.deepEqual(q.scope, [ref.collection]);
    const approved = ref.status === 'reference_defined';
    if (approved) assert.ok(ref.expected.pipeline.length);
    else assert.equal(ref.status, 'unscored');
    questions[q.id] = { dataset:q.dataset, collection:ref.collection, ambiguous:q.humanAmbiguous,
        category:q.category, approved, matched:subset.some(s => s.id === q.id) };
}
const groups = {};
for (const model of ['120b','20b']) {
    const cohort = model === '120b' ? queries : subset;
    for (const condition of ['C0a','C0b','C2']) {
        const key = model + ' ' + condition;
        const pipelines = [], unresolved = [], files = [];
        for (const source of summary.sources[key]) {
            const path = root + 'results/' + source.name;
            const sha256 = require('node:crypto').createHash('sha256').update(fs.readFileSync(path)).digest('hex');
            assert.equal(sha256, source.sha256);
            const db = new DatabaseSync(path, {readOnly:true});
            const records = db.prepare('SELECT query_id, record FROM outcomes ORDER BY query_id').all();
            const failures = db.prepare('SELECT count(*) AS n FROM failures').get().n;
            db.close();
            assert.equal(records.length, source.outcomes);
            assert.equal(failures, source.failedAttempts.length);
            files.push({path, sha256, failures, ids:records.map(r => r.query_id)});
            for (const {query_id:id, record} of records) {
                const r = JSON.parse(record), q = questions[id], last = r.steps.at(-1);
                assert.deepEqual([r.protocol,r.cohort,r.queryId,r.model,r.condition,r.dataset,r.scope,r.humanAmbiguous],
                    [freeze.protocol,'scored',id,'openai/gpt-oss-'+model,condition,q.dataset,[q.collection],q.ambiguous]);
                if (r.outcome === 'pipeline_generated') {
                    assert.ok(Array.isArray(last.pipeline) && last.pipeline.length);
                    assert.equal(last.collection,q.collection);
                    pipelines.push(id);
                } else {
                    assert.equal(r.outcome,'clarification_unresolved');
                    assert.ok(!last.pipeline?.length);
                    unresolved.push(id);
                }
            }
        }
        assert.deepEqual([...pipelines,...unresolved].sort(),cohort.map(q => q.id).sort());
        const approved = id => questions[id].approved;
        const counts = {total:cohort.length, ambiguous:cohort.filter(q => questions[q.id].ambiguous).length,
            approved:cohort.filter(q => approved(q.id)).length, pipelines:pipelines.length,
            approvedPipelines:pipelines.filter(approved).length, unresolved:unresolved.length,
            failedAttempts:files.reduce((n,f) => n+f.failures,0)};
        groups[key] = {counts, unresolved, files};
        console.error(key, Object.values(counts).join(' '),unresolved);
    }
}
const output = JSON.stringify({textSha256LF:inputs,questions,groups},null,2)+'\n';
const target = __dirname + '/inventory.json';
if (process.argv.includes('--write')) fs.writeFileSync(target,output,{flag:'wx'});
else assert.equal(fs.readFileSync(target,'utf8'),output);
