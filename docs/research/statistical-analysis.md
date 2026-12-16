# Phase 21 statistical analysis

The frozen GPT-OSS 120B extension saved 100 outcomes per condition. The same 100 questions appear in C0a, C0b and C2-Extended, with 38 annotator-labeled ambiguous questions (22 lexical, 16 paraphrase) and 62 clear questions. The cohort spans 81 `sample_supplies`, 18 `sample_analytics` and one `sample_mflix` question. The matched 20B comparison uses a 25-question subset of `sample_supplies` with five lexical, five paraphrase and 15 clear questions. Every required model–condition–question outcome was present. These are extension results. The accepted 100-query run used the baseline gate in C2 and reported 25/38 to 7/38 silent assumptions from C0b to C2. The accepted 25-query uniform-simulator comparison and Phase 20 exploratory runs retain their own scoring methods. [Protocol freeze](pilot.md#scored-protocol-frozen-on-15-december-2026) · [Accepted artifact audit](artifact-audit.md) · [Exploratory model audit](multi-model-audit.md)

## GPT-OSS 120B on 100 questions

| Outcome | C0a | C0b | C2-Extended |
| --- | ---: | ---: | ---: |
| Silent assumptions on ambiguous questions | 38/38 | 31/38 | 10/38 |
| Lexical | 22/22 | 21/22 | 0/22 |
| Paraphrase | 16/16 | 10/16 | 10/16 |
| Unnecessary questions on clear requests | 0/62 | 2/62 | 13/62 |
| Unresolved requests | 0/100 | 0/100 | 3/100 |
| Pipeline generated | 100/100 | 100/100 | 97/100 |
| Verifier-compliant among checked pipelines | — | — | 24/25 |
| Reviewed pipeline shape matched | 0/81 | 0/81 | 0/81 |
| Fixed-data execution equivalence scored | 0/81 | 0/81 | 0/81 |

From C0b to C2-Extended, silent assumptions decreased by **55.3 percentage points** on the same 38 ambiguous questions (81.6% to 26.3%, conservative 95% CI −75.5 to −23.0 points, exact McNemar p = 0.00000572). Of the 23 discordant pairs, 22 changed from silent to another outcome and one changed in the opposite direction. Lexical silence decreased by 95.5 points (95% CI −99.9 to −56.2). Paraphrase silence stayed at 10/16, with one change in each direction (95% CI for the difference −33.7 to 33.7 points). The C2 gate asked on all 22 lexical questions and on 13 clear questions. All six C2 paraphrase clarifications came from the model. Three lexical analytics questions (`analytics-0185`, `analytics-0187`, `analytics-0188`) remained unresolved because the protocol had no approved answer. Each counted as one turn. [Paired results](../../eval2/camera_ready/results/analysis/summary.json)

Unnecessary questions increased by **17.7 points** on the 62 clear requests (3.2% to 21.0%, 95% CI 1.5 to 31.2 points, exact McNemar p = 0.000977). Mean turns rose from 0.09 to 0.41 (paired increase 0.32, bootstrap 95% CI 0.23 to 0.42). The increase of three unresolved requests corresponds to +3.0 points across 100 pairs (95% CI −3.8 to 9.4, exact McNemar p = 0.25). The verifier issued a verdict on 25 C2 pipelines and flagged one. Report the verdict rate with its checked denominator. C0a and C0b had zero checked pipelines.

| Cost per completed question | C0a | C0b | C2-Extended |
| --- | ---: | ---: | ---: |
| Mean clarification turns | 0.00 | 0.09 | 0.41 |
| Mean recorded wall seconds | 25.61 | 14.39 | 12.20 |
| Median recorded wall seconds | 10.67 | 17.43 | 11.64 |
| Total reported generation responses | 100 | 109 | 103 |
| Total reported generation tokens | 243,630 | 262,824 | 248,697 |

C2-Extended used 141.3 fewer reported generation tokens per question than C0b (bootstrap 95% CI 23.5 to 272.7 fewer) and 0.06 fewer generation responses (95% CI 0.01 to 0.12 fewer). A gate request occurs before generation, and three gate requests ended without any generation. Wall time includes local pacing and retry waits within a saved outcome. Pacing differed across checkpoints, which limits interpretation of the wall-time comparisons. Total provider calls and total provider tokens are unavailable from these records. Reported generation counts are usage-bearing responses. They exclude capability probes, unsuccessful transport attempts and separately logged failures.

The shape checker returned `differs` on all 81 reference-eligible questions in each condition. It recognizes a narrow set of equivalent rewrites. The recorded pipelines frequently use different stage sequences and aliases, so the zero shape-match count cannot establish semantic accuracy. Mock execution supplied no fixed-data result pairs. Of the 100 questions, 19 lacked an approved reference and the other 81 lack result evidence. The analysis retains all 100 for interaction and coverage metrics. [Scoring protocol](correctness-scoring.md)

## Matched 120B and 20B on 25 questions

| Condition | Silent assumptions, 120B → 20B | Paired difference and 95% CI | Exact McNemar p | Mean turns, 120B → 20B |
| --- | ---: | ---: | ---: | ---: |
| C0a | 10/10 → 10/10 | 0.0 pp [−35.5, 35.5] | 1 | 0.00 → 0.00 |
| C0b | 10/10 → 4/10 | −60.0 pp [−90.1, 12.7] | 0.03125 | 0.00 → 0.24 |
| C2 | 5/10 → 1/10 | −40.0 pp [−77.2, 25.5] | 0.125 | 0.20 → 0.36 |

All six model–condition runs produced a pipeline for all 25 matched questions and asked zero unnecessary questions on the 15 clear cases. Both C2 runs asked on all five lexical questions. C2 paraphrase silence was 5/5 for 120B and 1/5 for 20B. The latter used four model questions after the gate did not ask. The C2 verifier returned compliant verdicts for 5/5 checked 120B pipelines and 5/9 checked 20B pipelines. It flagged two of the five pipelines checked in both runs on the 20B side (paired difference −40 points, 95% CI −88.6 to 54.7 points). The 20B model used 429.4 more reported generation tokens per question in C2 (bootstrap 95% CI 131.7 to 779.0 more). None of the 25 questions had fixed-data execution evidence. The small strata and wide intervals limit generalization beyond this supplies sample. [Run provenance](phase19-model-comparison.md) · [Matched estimates](../../eval2/camera_ready/results/analysis/summary.json)

## Definitions and reproduction

- A silent assumption is a generated pipeline for an annotator-labeled ambiguous question with no request for clarification. An unnecessary question is any recorded clarification request on an annotator-labeled clear question, including cases where the simulator bypassed the question. Strata use the frozen benchmark categories within the annotator-labeled ambiguous subset. Turns count requests even when there is no approved reply.
- The analysis uses the question as the paired unit. Binary marginal rates use 95% Wilson intervals. Paired changes are after minus before. Binary intervals bound the difference of the two discordant proportions using simultaneous 97.5% two-sided Clopper–Pearson intervals and Bonferroni coverage. The exact two-sided McNemar test uses only discordant pairs and can yield a small p-value even when the more conservative difference interval includes zero. Inference is nominal and carries no multiple-comparison adjustment. Continuous contrasts use a 10,000-draw percentile bootstrap over paired query differences with seed 830. The bootstrap describes query-level variation under the observed run conditions. It cannot capture variation across repeated inference runs or pacing windows.
- Paired denominators are the intersection of eligible records for the metric. Compliance pass rates are conditional on a checked verdict, and the controls supply no comparable verdicts. The matched 120B rows reuse the corresponding Phase 16–18 records. The primary, matched and exploratory cohorts are never pooled. The four 120B and one 20B failed attempts are listed by source checkpoint and are outside the outcome denominators.

From the repository root with the frozen Node and server dependency versions, regenerate the machine-readable report and LaTeX tables, or verify the saved outputs without writing them.

```powershell
node eval2/camera_ready/verification/analyzePhase21.js --write
node eval2/camera_ready/verification/analyzePhase21.js
```

The script reads all ten scored SQLite checkpoints in read-only mode. It verifies SQLite integrity, frozen identities, expected IDs and cross-checkpoint uniqueness. The summary records checkpoint SHA-256 digests, counts, failure attempts and all paired endpoints. Report tables derive from that same summary. No model calls are needed. [Analysis script](../../eval2/camera_ready/verification/analyzePhase21.js) · [JSON summary](../../eval2/camera_ready/results/analysis/summary.json) · [LaTeX tables](../../eval2/camera_ready/results/analysis/tables.tex)
