# Phase 25A · Execution agreement on fixed MongoDB data

**Fewer silent assumptions did not translate into a demonstrated gain in strict result agreement.** In the frozen GPT-OSS 120B extension, C0b agreed on 17/81 questions and C2 on 14/81. Six of the seven losses returned the entire correct top ten plus eight additional products. One lost the receipt identifier. These observations explain the measured difference. They do not establish that clarification makes query reasoning worse.

[Run 001 analysis](../../eval2/camera_ready/results/execution-correctness/run-001/analysis.md) · [Statistical tables](../../eval2/camera_ready/results/execution-correctness/run-001/tables-preview.pdf) · [Diagnostic review](../../eval2/camera_ready/results/execution-correctness/run-001/disagreement-review.md) · [Verification](../../eval2/camera_ready/results/execution-correctness/run-001/verification.md)

## Evidence and study question

The [accepted manuscript](../../manuscript/main.tex) describes 330 annotated questions over three MongoDB databases and 318 questions scored for gate performance. Its 100-question generation study used the baseline gate without the verifier in C2. Silent assumptions fell from 25/38 (65.8%) to 7/38 (18.4%), driven by lexical ambiguity. Paraphrases remained difficult and clear requests sometimes triggered unnecessary questions. The separate uniform-simulator comparison on 25 supplies questions gave both C0b and C2 20/25 pipeline-check passes. Those checks did not compare executed result sets. The [historical model comparison](../../models/README.md) remains exploratory given different generation settings and targeted reruns.

Phase 25A asks whether the [frozen extension](statistical-analysis.md) also improved agreement with approved query results. It reuses ten SQLite checkpoints with 300 GPT-OSS 120B and 75 GPT-OSS 20B outcomes. C0a generated directly. C0b allowed model clarification. C2 used the extended gate and interpretation verifier. C0b and C2 shared a one-reply simulated budget and validated examples. The [generation freeze](../../eval2/camera_ready/protocol-freeze-v1.json) records Groq, temperature 0.1, top-p 1 and a 2,048-token cap. No new inference or human study took place. The author reports manual voice and typed frontend checks of collection selection, clarification and direct execution. These functional observations provide no satisfaction or accuracy measurements.

## Coverage and method

| 120B database | Questions | Approved ambiguous | Approved clear | Excluded |
|---|---:|---:|---:|---:|
| Supplies | 81 | 22 | 46 | 13 |
| Analytics | 18 | 12 | 0 | 6 |
| Movies | 1 | 1 | 0 | 0 |
| Total | 100 | 35 | 46 | 19 |

The approved subset covers 19 lexical and 16 paraphrase questions plus 46 clear questions. Human labels determine ambiguity. All three unresolved C2 requests lack approved intentions and references, so coverage excludes them from the primary comparison. They remain in interaction measures. The matched comparison covers the same 25 supplies questions for both models (10 ambiguous, 15 clear). It overlaps the 100-question cohort.

The historical export was unavailable. Two [deterministic synthetic fixtures](../../eval2/camera_ready/results/execution-correctness/fixtures.cjs) contain 15 and 16 receipts respectively, each with seven transaction buckets and 15 film or series records. They vary revenue, units, prices, leaders and date boundaries. The [manifest](../../eval2/camera_ready/results/execution-correctness/run-001/manifest.json) pins inputs, eligible IDs and versions. Node 24.17.0 and driver 6.21.0 read a disposable authenticated MongoDB 8.0.8 instance on loopback. The runner executed approved references first, checked candidate scope and safety, then replayed unchanged stored stages under a read-only role with a five-second server limit.

All 162 approved reference reads returned rows. Of 750 candidate fixture keys, 734 executed, 10 returned server errors and six lacked a pipeline after unresolved clarification. These counts represent two fixtures per question and condition. Five earlier generation failures were retained separately. Each question contributed once per configuration.

The [frozen rules](../../eval2/camera_ready/results/execution-correctness/protocol.md) require agreement on both fixtures. A disagreement takes precedence over indeterminacy. Other incomplete comparisons count as non-successes. Purchase membership uses a multiset of receipt IDs. Rankings require exact cardinality, canonical identity and exact numeric metrics in order, with substitutions allowed within complete ties. The default is ten when no count is supplied. Unrecognized aliases and missing occurrence indices can make a plausible result indeterminate. Finite agreement cannot establish general semantic equivalence.

## Results and uncertainty

| 120B condition | Both reads executed, all IDs | Agreement (Wilson 95% CI) | Disagree | Indeterminate | Agreement among eligible executed |
|---|---:|---:|---:|---:|---:|
| C0a | 98/100 | 23/81 (28.4%, 19.7–39.0%) | 4 | 54 | 23/79 |
| C0b | 100/100 | 17/81 (21.0%, 13.5–31.1%) | 13 | 51 | 17/81 |
| C2 | 96/100 | 14/81 (17.3%, 10.6–26.9%) | 23 | 44 | 14/80 |

The primary C2 minus C0b difference was **−3.7 percentage points** (95% paired percentile bootstrap CI −12.3 to +3.7, two-sided exact McNemar p = 0.5488). Four pairs gained agreement, seven lost it, ten agreed in both and 60 in neither. Of those 60, 42 were indeterminate in both. The interval allows a decrease or a small improvement. The bootstrap used 10,000 draws of paired questions with seed 830. The primary significance level was 0.05.

On the [full 100 questions](statistical-analysis.md), C0b to C2 silence fell from 31/38 to 10/38. Lexical silence fell from 21/22 to 0/22 while paraphrase silence stayed at 10/16. Unnecessary clarification rose from 2/62 to 13/62. Mean turns increased by 0.32 (95% CI 0.23 to 0.42). Reported generation tokens per question fell by 141.3 (95% CI 23.5 to 272.7 fewer), but the eligible-only change was −23.8 (95% CI −115.0 to +62.0). Usage-bearing responses omit probes and failed attempts. Different pacing limits wall-time interpretation.

All other comparisons are exploratory and unadjusted. Agreement for C0b and C2 was 9/19 and 5/19 on eligible lexical questions, 3/16 and 4/16 on paraphrases, and 5/46 in both on clear questions. Among 22 silent-to-asked transitions, 19 were eligible and two gained agreement while six lost it. On the full eligible cohort C2 scored 11.1 points below C0a (95% CI −21.0 to −2.5, p = 0.0352). On the matched 25, C0a, C0b and C2 respectively agreed on 7, 6 and 4 questions for 120B and 7, 5 and 4 for 20B. No component effect or broad model advantage follows from these contrasts.

## What the diagnostics explain

The [case review](../../eval2/camera_ready/results/execution-correctness/run-001/disagreement-review.md) preserved all original scores. Across all 23 C2 disagreements, 17 had an agreeing first ten with extra rows. Three trade lists matched the first ten quantities but lacked trade indices. One ranked trades by value instead of quantity. Two used literal date or decimal wrappers that did not match the typed fields. Candidate JSON was replayed literally while references were decoded from Extended JSON. The original runtime types are uncertain.

Among 44 indeterminate C2 outcomes, eight had matching fixture receipt dates and 17 had matching visible item names and metrics. These checks cannot recover missing identities. Other cases include grouping by product instead of ranking individual purchases, confusing revenue with units and returning a series for a film query. The common trade price conceals some metric errors. Sparse analytics and film coverage, repeated wording and two weakly discriminating tied rankings limit generalization.

Of 25 checked C2 pipelines, 4/24 compliant cases and the one flagged case agreed. The flagged pipeline computed revenue through an intermediate field, a likely missed dependency. The 20 compliant disagreements concern length or omitted trade identity outside the verifier's metric and direction checks. Eligible unchecked queries agreed in 9/56 cases. Selection into checking prevents a causal comparison.

## Drafting and reviewer implications

Suggested manuscript wording follows.

> In a separate replay of the extended system on two synthetic MongoDB fixtures, strict agreement on 81 reference-eligible questions was 17/81 with model clarification and 14/81 with the extended gate and verifier (paired difference −3.7 percentage points, 95% CI −12.3 to +3.7). The reduction in silent assumptions did not establish improved result agreement. Six of seven losses returned the correct first ten products plus additional rows. Missing identifiers and restricted reference coverage limit interpretation.

For Reviewer 1, report the matched comparison and reproducible rules alongside the database imbalance. For Reviewer 2, pair the complete simulated run with the conditional reference coverage, interaction costs and negative result. Keep the accepted evidence and extension in separate text and tables. Any later manuscript integration should update the abstract, results, discussion and conclusion consistently.

**A separate Phase 25B sensitivity study is warranted.** Freeze independent review criteria before rescoring. Keep strict agreement as the anchor. Evaluate prefix agreement only for unspecified limits and review intent separately for grouping, aliases and projected identities. Use blinded judgments, retain unresolved cases, vary trade prices and include repeated qualifying lines. Report any changed rules as post hoc. No such study has started.

## Reproduction

Follow the [run instructions](../../eval2/camera_ready/results/execution-correctness/run-001/reproduce.md) for fresh isolated replay and the [verification checklist](../../eval2/camera_ready/results/execution-correctness/run-001/verification.md) for the existing outputs. Local checkpoint files are required. The [inventory](../../eval2/camera_ready/results/execution-correctness/inventory.json) identifies their paths and hashes.
