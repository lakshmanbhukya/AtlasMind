'use strict';
const { DatabaseSync } = require('node:sqlite');
const { isDeepStrictEqual } = require('node:util');
const { fs, path, root, hash, json, read, lines, verify, inventory, assert } = require('../execution-correctness/study.cjs');
const { score } = require('../execution-correctness/compare.cjs');
const { runClarificationProtocol } = require('../../clarificationProtocol');
const digest = value => hash(JSON.stringify(value));
const key = r => [r.model,r.condition,r.id,r.fixture].join('/');
const prior = 'eval2/camera_ready/results/execution-correctness/';
const checkpoint = JSON.parse(read('checkpoint.json'));
const batchNames = Object.keys(checkpoint.batches);

function index(rows) {
    const map = new Map();
    for (const row of rows) {
        assert.ok(!map.has(key(row)), 'Duplicate '+key(row));
        map.set(key(row),row);
    }
    return map;
}

function differences(expected, actual) {
    return [...new Set([...expected.keys(),...actual.keys()])]
        .filter(k => !isDeepStrictEqual(expected.get(k),actual.get(k))).sort();
}

async function sources() {
    const expected = [], records = {}, files = {};
    for (const [group,info] of Object.entries(inventory.groups)) {
        const [model,condition] = group.split(' ');
        for (const file of info.files) {
            files[file.path] = file.sha256;
            const db = new DatabaseSync(path.join(root,file.path),{readOnly:true});
            try {
                for (const {record} of db.prepare('SELECT record FROM outcomes ORDER BY query_id').all()) {
                    const r = JSON.parse(record), id = r.queryId;
                    let step = 0, reply = null;
                    // Recreate only simulator inputs, feeding saved responses back to the protocol.
                    const {clarification} = await runClarificationProtocol({queryId:id,condition,
                        execute: async ({text,clarifications,bypassAmbiguity}) => {
                            if (step) reply = digest({text,clarifications,bypassAmbiguity});
                            const data = r.steps[step++];
                            return {statusCode:data.statusCode,data};
                        }});
                    assert.equal(step,r.steps.length);
                    assert.deepEqual(clarification,r.clarification);
                    const pipeline = r.steps.at(-1).pipeline;
                    const pipelineHash = pipeline ? digest(pipeline) : null;
                    records[[model,condition,id].join('/')] = {pipelineHash,reply,trace:digest(clarification)};
                    for (const fixture of ['A','B']) expected.push({model,condition,id,fixture,
                        pipelineHash,source:file.path,outcome:r.outcome});
                }
            } finally { db.close(); }
        }
    }
    return {expected:index(expected),records,files};
}

function summarize(rows) {
    const counts = {}, pairs = {both:0,gains:0,losses:0,neither:0};
    for (const [id,q] of Object.entries(inventory.questions)) {
        const success = {};
        for (const group of Object.keys(inventory.groups)) {
            const [model,condition] = group.split(' ');
            if (model==='20b' && !q.matched) continue;
            const pair = ['A','B'].map(f => rows.get([model,condition,id,f].join('/')));
            const executed = pair.every(r=>r.status==='executed');
            const agreement = pair.every(r=>r.comparison==='agreement');
            const disagreement = pair.some(r=>r.comparison==='disagreement');
            if (model==='120b') success[condition] = agreement;
            for (const cohort of ['full','matched']) {
                if (cohort==='full' ? model==='20b' : !q.matched) continue;
                const c = counts[cohort+' '+group] ??= {total:0,generated:0,executed:0,eligible:0,
                    eligibleExecuted:0,agreement:0,disagreement:0,indeterminate:0};
                c.total++;
                c.generated += Number(pair.every(r=>r.status!=='unresolved'));
                c.executed += Number(executed);
                if (!q.approved) continue;
                c.eligible++;
                c.eligibleExecuted += Number(executed);
                c[agreement?'agreement':disagreement?'disagreement':'indeterminate']++;
            }
        }
        if (q.approved) pairs[success.C2 ? (success.C0b?'both':'gains') : (success.C0b?'losses':'neither')]++;
    }
    return {pairs,counts};
}

function published() {
    const counts = {};
    for (const line of read('analysis.md').split('## Question-level outcomes')[1].split('## ')[0].split('\n').filter(l=>/^\| (full|matched) (120b|20b) (C0a|C0b|C2) \|/.test(l))) {
        const [,group,coverage,all,generated,rate,conditional,disagree,unknown] = line.split('|').map(x=>x.trim());
        assert.ok(!counts[group],group);
        const [eligible,total] = coverage.split('/').map(Number);
        counts[group] = {total,generated:Number(generated.split('/')[1]),executed:parseInt(all),eligible,
            eligibleExecuted:Number(conditional.split('/')[1]),agreement:parseInt(rate),
            disagreement:Number(disagree),indeterminate:parseInt(unknown)};
    }
    assert.equal(Object.keys(counts).length,9);
    return counts;
}

async function audit() {
    verify();
    const {expected,records,files} = await sources();
    const batches = batchNames.flatMap(lines);
    const actual = index(batches.map(({model,condition,id,fixture,pipelineHash=null,source,outcome}) =>
        ({model,condition,id,fixture,pipelineHash,source,outcome})));
    const sourceDifferences = differences(expected,actual);
    const saved = index(lines('comparisons.jsonl'));
    const rebuilt = index(score().trim().split('\n').map(JSON.parse));
    const decisionDifferences = differences(saved,rebuilt);
    const wanted = {primary:300,secondary:75,batches:12,keys:750,executed:734,failed:10,unresolved:6,
        pairs:{both:10,gains:4,losses:7,neither:60},counts:published()};
    const observed = {primary:0,secondary:0,batches:batchNames.length,keys:actual.size,executed:0,failed:0,unresolved:0};
    for (const k of Object.keys(records)) observed[k.startsWith('120b/')?'primary':'secondary']++;
    for (const r of batches) observed[r.status]++;
    if (!sourceDifferences.length && !decisionDifferences.length) Object.assign(observed,summarize(rebuilt));
    const {node,mongo,driver} = JSON.parse(read('manifest.json'));
    const environment = {node,mongo,driver,sqlite:process.versions.sqlite};
    const paths = [...Object.keys(inventory.textSha256LF),'eval2/camera_ready/clarificationProtocol.js',
        ...['audit.cjs','compare.cjs','study.cjs','protocol.md','inventory.json','fixtures.cjs'].map(n=>prior+n),
        ...['manifest.json','checkpoint.json','reference-check.json','references.jsonl','comparisons.jsonl',
            'analysis.md',...batchNames].map(n=>prior+'run-001/'+n)];
    for (const name of paths) files[name] = hash(fs.readFileSync(path.join(root,name)));
    const inputs = {environment,environmentHash:digest(environment),missingDependencies:[],files,
        auditHash:hash(fs.readFileSync(__filename)),records};
    const result = {passed:isDeepStrictEqual(wanted,observed),expected:wanted,observed,
        sourceDifferences,decisionDifferences,inventoryHash:hash(json(inputs))};
    for (const [name,data] of Object.entries({'inventory.json':inputs,'strict-audit.json':result})) {
        const target = path.join(__dirname,'run-001',name);
        if (process.argv.includes('--write') && !fs.existsSync(target)) fs.writeFileSync(target,json(data),{flag:'wx'});
        assert.ok(fs.readFileSync(target,'utf8')===json(data),name+' changed');
    }
    assert.ok(result.passed,'Strict audit failed');
    console.log(observed.pairs,'All nine rows and 750 fixture decisions verified.');
}
module.exports = {index,differences,summarize,published};
if (require.main===module) audit();


