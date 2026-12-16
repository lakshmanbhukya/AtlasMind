const {DatabaseSync} = require('node:sqlite');
const {assert,path,root,verify,hash,read,lines,json,write,inventory} = require('./study.cjs');
const prior = require('../analysis/summary.json');
const sum = a => a.reduce((s,x)=>s+x,0);
function save(name,data) {
    if (process.argv.includes('--write')) write(name,data);
    assert.equal(read(name),data,name);
}
function join() {
    for (const [name,h] of Object.entries(JSON.parse(read('step5-hashes.json'))))
        assert.equal(hash(read(name)),h,name);
    verify();
    assert.equal(require('./compare.cjs').score(),read('comparisons.jsonl'));
    const comparisons = Object.groupBy(lines('comparisons.jsonl'),r=>[r.model,r.condition,r.id].join('/'));
    const rows = [];
    for (const [group,{files}] of Object.entries(inventory.groups)) {
        const [model,condition] = group.split(' ');
        for (const file of files) {
            const db = new DatabaseSync(path.join(root,file.path),{readOnly:true});
            for (const {record} of db.prepare('SELECT record FROM outcomes ORDER BY query_id').all()) {
                const r = JSON.parse(record), id = r.queryId, q = inventory.questions[id];
                const pair = comparisons[[model,condition,id].join('/')];
                assert.deepEqual(pair.map(x=>x.fixture),['A','B']);
                const executed = pair.every(x=>x.status==='executed');
                const outcome = !q.approved ? 'excluded' : pair.some(x=>x.comparison==='disagreement') ?
                    'disagreement' : pair.every(x=>x.comparison==='agreement') ? 'agreement' : 'indeterminate';
                const asks = r.steps.filter(s=>s.needsClarification);
                const verdict = r.steps.at(-1).diagnostics?.compliance;
                const usage = r.steps.flatMap(s=>s.diagnostics?.usage || []);
                const unresolved = r.outcome==='clarification_unresolved';
                rows.push({group,id,...q,executed,outcome,success:q.approved?Number(outcome==='agreement'):null,
                    fixtures:pair.map(({fixture,status,comparison,reason})=>({fixture,status,comparison,reason})),
                    source:asks.map(s=>s.clarificationSource || 'unknown').join('+') || 'none',
                    silentAssumption:q.ambiguous ? Number(!asks.length && !unresolved) : null,
                    unnecessaryQuestion:q.ambiguous ? null : Number(asks.length>0),
                    unresolved:Number(unresolved),turns:r.clarification.turns,
                    verifier:verdict?.checked ? (verdict.compliant?'compliant':'flagged'):'unchecked',
                    totalTokens:sum(usage.map(u=>u.total_tokens)),responses:usage.length});
            }
            db.close();
        }
    }
    assert.equal(new Set(rows.map(r=>r.group+r.id)).size,375);
    assert.equal(rows.length,375);
    return rows;
}
function rate(events,n) {
    if (!n) return {events,n,rate:null,ci95:null};
    const p=events/n, z=1.959963984540054, d=1+z*z/n;
    const center=(p+z*z/(2*n))/d, w=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;
    return {events,n,rate:p,ci95:[events?center-w:0,events===n?1:center+w]};
}
function describe(rows) {
    const n=rows.length, eligible=rows.filter(r=>r.approved);
    const count = f=>eligible.filter(f).length;
    const successes=count(r=>r.success);
    const event = k=>rate(sum(rows.map(r=>r[k])),rows.filter(r=>r[k]!=null).length);
    const total = k=>sum(rows.map(r=>r[k]));
    const cost = k=>({total:total(k),mean:total(k)/n});
    const indeterminate=count(r=>r.outcome==='indeterminate');
    const disagreement=count(r=>r.outcome==='disagreement');
    assert.equal(successes+indeterminate+disagreement,eligible.length);
    return {n,coverage:rate(eligible.length,n),excluded:n-eligible.length,
        execution:rate(rows.filter(r=>r.executed).length,n),
        generatedExecution:rate(rows.filter(r=>r.executed).length,n-total('unresolved')),
        eligibleExecution:rate(count(r=>r.executed),eligible.length),
        agreement:rate(successes,eligible.length),conditional:rate(successes,count(r=>r.executed)),
        disagreement,indeterminate,indeterminateExecuted:count(r=>r.executed && r.outcome==='indeterminate'),
        determinateOnly:rate(successes,successes+disagreement),sparse:eligible.length<10,
        silentAssumption:event('silentAssumption'),unnecessaryQuestion:event('unnecessaryQuestion'),
        unresolved:event('unresolved'),turns:cost('turns'),totalTokens:cost('totalTokens'),responses:cost('responses')};
}
function summarize(rows,cohort) {
    const result={};
    for (const [group,old] of Object.entries(cohort.byRun)) {
        const byId=new Map(rows.filter(r=>r.group===group).map(r=>[r.id,r]));
        const selected=cohort.queryIds.map(id=>byId.get(id));
        const metrics=describe(selected);
        for(const k of ['silentAssumption','unnecessaryQuestion','unresolved','turns','totalTokens']) {
            for(const f of ['events','n','total']) if (f in metrics[k]) assert.equal(metrics[k][f],old.metrics[k][f]);
        }
        assert.equal(metrics.responses.total,old.metrics.reportedGenerationResponses.total);
        assert.equal(selected.filter(r=>r.verifier!=='unchecked').length,old.metrics.verifierChecked.events);
        assert.equal(selected.filter(r=>r.verifier==='compliant').length,old.metrics.verifierCompliant.n ? old.metrics.verifierCompliant.events : 0);
        const strata={};
        for(const k of ['category','dataset','source','verifier','silentAssumption','unnecessaryQuestion','approved']) {
            strata[k]=Object.fromEntries(Object.entries(Object.groupBy(selected,r=>r[k]))
                .filter(([label])=>label!=='null').map(([label,a])=>[label,describe(a)]));
        }
        result[group]={metrics,strata};
    }
    return result;
}
if (require.main===module) {
    const rows=join();
    const report={full:summarize(rows,prior.full120b),matched:summarize(rows,prior.matchedModels)};
    save('questions.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    save('metrics.json',json(report));
    for (const [cohort,data] of Object.entries(report)) for(const [g,{metrics:m}] of Object.entries(data))
        console.log(cohort,g,m.agreement.events,m.disagreement,m.indeterminate,m.conditional.n,m.execution.events);
}
module.exports={save,prior,sum,rate};

