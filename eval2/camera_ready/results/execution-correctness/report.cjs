const {read}=require('./study.cjs');
const {save}=require('./metrics.cjs');
const metrics=JSON.parse(read('metrics.json')), pairs=JSON.parse(read('paired.json'));
const out=['# Run 001 · Fixed-data metrics and paired analysis','',
'The prespecified 120B comparison did not establish higher agreement with C2. Agreement fell from 17/81 to 14/81. Four questions gained agreement and seven lost it. Ten agreed in both conditions and 60 in neither. The interval includes both a decrease and a small increase. These results concern the frozen extension and two synthetic fixtures. They do not establish general semantic equivalence.','',
'## Question-level outcomes','',
'Each query counts once per condition. Both reads must agree. A disagreement on either fixture takes precedence over missing evidence. Other incomplete comparisons count as indeterminate and remain in the primary denominator. Execution requires both reads to succeed. Conditional agreement uses only eligible questions executed on both fixtures. All intervals on proportions use Wilson 95% limits.',''];
function table(header,rows) {
    out.push('| '+header.join(' | ')+' |','| '+header.map(()=> '---').join(' | ')+' |',
        ...rows.map(row=>'| '+row.join(' | ')+' |'),'');
}
const frac=r=>r.events+'/'+r.n;
const pct=r=>r.n?frac(r)+' ('+(100*r.rate).toFixed(1)+'%, '+r.ci95.map(x=>(100*x).toFixed(1)).join('–')+'%)':'—';
const diff=(r,d=1)=>r.delta.toFixed(d)+' ['+r.ci95.map(x=>x.toFixed(d)).join(', ')+']';
const groups=Object.entries(metrics).flatMap(([c,data])=>Object.entries(data).map(([g,r])=>[c+' '+g,r.metrics]));
table(['Cohort','Coverage','Executed / all','Executed / generated','Agreement (95% CI)','Conditional','Disagree','Indeterminate (executed)','Determinate only'],
    groups.map(([g,m])=>[g,frac(m.coverage),frac(m.execution),frac(m.generatedExecution),pct(m.agreement),frac(m.conditional),m.disagreement,m.indeterminate+' ('+m.indeterminateExecuted+')',frac(m.determinateOnly)]));
out.push('The full cohort excludes 19 questions without approved references, including all three unresolved C2 requests. All matched questions have references. The 25 supplies questions overlap the full cohort. Indeterminacy includes unavailable identity fields, unapproved aliases and execution errors. Among the 81 primary pairs, 42 were indeterminate in both conditions. Restricting to determinate outcomes changes the denominators by condition and cannot replace the paired estimate.','',
'## Paired comparisons','',
'Only the first row is primary. Others are exploratory, with unadjusted p-values. Differences subtract the first configuration from the second. Gains and losses count discordant binary success pairs. Two-sided exact McNemar tests use the binomial null at 0.5. Paired percentile intervals resample question differences 10,000 times with seed 830 using the Phase 21 generator and query order. Sparse or constant differences can yield unstable or degenerate intervals.','');
const row=(label,r)=>[label,frac(r.before),frac(r.after),diff(r),r.gains.length,r.losses.length,r.p.toFixed(4)];
const header=['Contrast','Before','After','Change in points [95% CI]','Gains','Losses','Exact p'];
const label=r=>r.cohort+' '+r.before+' → '+r.after;
table(header,pairs.map(r=>row(label(r),r.agreement)));
out.push('The exploratory 120B C2 versus C0a difference was negative (unadjusted p = 0.0352). This comparison does not isolate the effect of any one component.','',
'## Exploratory 120B C0b → C2 strata','',
'Human labels determine the clear stratum, including two eligible questions designed as lexical but labeled clear. Raw design categories remain separate in metrics.json. The single film question cannot support a database-level inference.','');
table(header,Object.values(pairs[0].strata).flatMap(s=>Object.entries(s).map(([k,r])=>row(k,r))));
out.push('Of 22 ambiguous questions that changed from silent generation to a clarification request, 19 had references. Agreement changed from 9/19 to 5/19, with two gains and six losses. This subset is selected by observed behavior. It cannot identify a causal effect of clarification.','',
'## Interaction and reported generation costs','');
table(['Cohort','Silent / ambiguous','Asked / clear','Unresolved','Turns','Usage responses','Tokens'],
    groups.map(([g,m])=>[g,frac(m.silentAssumption),frac(m.unnecessaryQuestion),frac(m.unresolved),m.turns.total,m.responses.total,m.totalTokens.total]));
table(['Contrast','All paired IDs','Mean turn change [95% CI]','Mean token change [95% CI]','Mean response change [95% CI]'],
    pairs.map(r=>[label(r),r.costs.turns.n,diff(r.costs.turns,2),diff(r.costs.totalTokens),diff(r.costs.responses,2)]));
out.push('Across all 100 questions, reported generation tokens decreased by 141.3 per question. Restricting to 81 eligible pairs gives '+diff(pairs[0].eligibleCosts.totalTokens)+' tokens and '+diff(pairs[0].eligibleCosts.turns,2)+' turns. Only usage-bearing generation responses are counted. Probes, failed attempts and other provider costs are unavailable. Clarifications were simulated.','',
'## Clarification source and final verifier status','',
'The two breakdowns overlap. Each lists observed groups only. Unchecked includes requests without a generated pipeline. Fewer than ten eligible questions is flagged as sparse for display. Selection into checking or clarification depends on the pipeline and request.','');
table(['Cohort','Grouping','Value','All IDs','Agreement','Disagree','Indeterminate','Sparse'],
    Object.entries(metrics).flatMap(([c,data])=>Object.entries(data).flatMap(([g,r])=>['source','verifier'].flatMap(k=>
        Object.entries(r.strata[k]).map(([v,m])=>[c+' '+g,k,v,m.n,frac(m.agreement),m.disagreement,m.indeterminate,m.sparse?'yes':''])))));
out.push('Among 120B C2 questions, 5/25 checked pipelines agreed, including 4/24 compliant and the one flagged case. Among eligible unchecked questions, 9/56 agreed. A verifier verdict concerns interpretation compliance and cannot substitute for result comparison.','',
'## Reproduction','',
'From the parent execution-correctness directory run `node metrics.cjs`, `node paired.cjs`, `node report.cjs` and `node --test analysis.test.cjs`. The first three commands verify saved outputs by default. Use --write only for initial creation in a fresh reproduction. [Question rows](questions.jsonl), [metrics](metrics.json) and [paired estimates](paired.json) include the underlying counts, transitions, costs and subgroup results.','');
save('analysis.md',out.join('\n'));
