# Run 001 · Fixed-data metrics and paired analysis

The prespecified 120B comparison did not establish higher agreement with C2. Agreement fell from 17/81 to 14/81. Four questions gained agreement and seven lost it. Ten agreed in both conditions and 60 in neither. The interval includes both a decrease and a small increase. These results concern the frozen extension and two synthetic fixtures. They do not establish general semantic equivalence.

## Question-level outcomes

Each query counts once per condition. Both reads must agree. A disagreement on either fixture takes precedence over missing evidence. Other incomplete comparisons count as indeterminate and remain in the primary denominator. Execution requires both reads to succeed. Conditional agreement uses only eligible questions executed on both fixtures. All intervals on proportions use Wilson 95% limits.

| Cohort | Coverage | Executed / all | Executed / generated | Agreement (95% CI) | Conditional | Disagree | Indeterminate (executed) | Determinate only |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| full 120b C0a | 81/100 | 98/100 | 98/100 | 23/81 (28.4%, 19.7–39.0%) | 23/79 | 4 | 54 (52) | 23/27 |
| full 120b C0b | 81/100 | 100/100 | 100/100 | 17/81 (21.0%, 13.5–31.1%) | 17/81 | 13 | 51 (51) | 17/30 |
| full 120b C2 | 81/100 | 96/100 | 96/97 | 14/81 (17.3%, 10.6–26.9%) | 14/80 | 23 | 44 (43) | 14/37 |
| matched 120b C0a | 25/25 | 25/25 | 25/25 | 7/25 (28.0%, 14.3–47.6%) | 7/25 | 1 | 17 (17) | 7/8 |
| matched 20b C0a | 25/25 | 24/25 | 24/25 | 7/25 (28.0%, 14.3–47.6%) | 7/24 | 3 | 15 (14) | 7/10 |
| matched 120b C0b | 25/25 | 25/25 | 25/25 | 6/25 (24.0%, 11.5–43.4%) | 6/25 | 2 | 17 (17) | 6/8 |
| matched 20b C0b | 25/25 | 25/25 | 25/25 | 5/25 (20.0%, 8.9–39.1%) | 5/25 | 7 | 13 (13) | 5/12 |
| matched 120b C2 | 25/25 | 25/25 | 25/25 | 4/25 (16.0%, 6.4–34.7%) | 4/25 | 6 | 15 (15) | 4/10 |
| matched 20b C2 | 25/25 | 24/25 | 24/25 | 4/25 (16.0%, 6.4–34.7%) | 4/24 | 10 | 11 (10) | 4/14 |

The full cohort excludes 19 questions without approved references, including all three unresolved C2 requests. All matched questions have references. The 25 supplies questions overlap the full cohort. Indeterminacy includes unavailable identity fields, unapproved aliases and execution errors. Among the 81 primary pairs, 42 were indeterminate in both conditions. Restricting to determinate outcomes changes the denominators by condition and cannot replace the paired estimate.

## Paired comparisons

Only the first row is primary. Others are exploratory, with unadjusted p-values. Differences subtract the first configuration from the second. Gains and losses count discordant binary success pairs. Two-sided exact McNemar tests use the binomial null at 0.5. Paired percentile intervals resample question differences 10,000 times with seed 830 using the Phase 21 generator and query order. Sparse or constant differences can yield unstable or degenerate intervals.

| Contrast | Before | After | Change in points [95% CI] | Gains | Losses | Exact p |
| --- | --- | --- | --- | --- | --- | --- |
| full 120b C0b → 120b C2 | 17/81 | 14/81 | -3.7 [-12.3, 3.7] | 4 | 7 | 0.5488 |
| full 120b C0a → 120b C0b | 23/81 | 17/81 | -7.4 [-14.8, -1.2] | 1 | 7 | 0.0703 |
| full 120b C0a → 120b C2 | 23/81 | 14/81 | -11.1 [-21.0, -2.5] | 3 | 12 | 0.0352 |
| matched 120b C0b → 120b C2 | 6/25 | 4/25 | -8.0 [-20.0, 0.0] | 0 | 2 | 0.5000 |
| matched 120b C0a → 120b C0b | 7/25 | 6/25 | -4.0 [-12.0, 0.0] | 0 | 1 | 1.0000 |
| matched 120b C0a → 120b C2 | 7/25 | 4/25 | -12.0 [-28.0, 0.0] | 0 | 3 | 0.2500 |
| matched 20b C0b → 20b C2 | 5/25 | 4/25 | -4.0 [-20.0, 8.0] | 1 | 2 | 1.0000 |
| matched 20b C0a → 20b C0b | 7/25 | 5/25 | -8.0 [-24.0, 8.0] | 1 | 3 | 0.6250 |
| matched 20b C0a → 20b C2 | 7/25 | 4/25 | -12.0 [-32.0, 8.0] | 2 | 5 | 0.4531 |
| matched 120b C0a → 20b C0a | 7/25 | 7/25 | 0.0 [-12.0, 12.0] | 1 | 1 | 1.0000 |
| matched 120b C0b → 20b C0b | 6/25 | 5/25 | -4.0 [-24.0, 16.0] | 3 | 4 | 1.0000 |
| matched 120b C2 → 20b C2 | 4/25 | 4/25 | 0.0 [-20.0, 20.0] | 3 | 3 | 1.0000 |

The exploratory 120B C2 versus C0a difference was negative (unadjusted p = 0.0352). This comparison does not isolate the effect of any one component.

## Exploratory 120B C0b → C2 strata

Human labels determine the clear stratum, including two eligible questions designed as lexical but labeled clear. Raw design categories remain separate in metrics.json. The single film question cannot support a database-level inference.

| Contrast | Before | After | Change in points [95% CI] | Gains | Losses | Exact p |
| --- | --- | --- | --- | --- | --- | --- |
| AMB_LEX | 9/19 | 5/19 | -21.1 [-47.4, 5.3] | 2 | 6 | 0.2891 |
| clear | 5/46 | 5/46 | 0.0 [-6.5, 6.5] | 1 | 1 | 1.0000 |
| AMB_PARA | 3/16 | 4/16 | 6.3 [0.0, 18.8] | 1 | 0 | 1.0000 |
| sample_supplies | 17/68 | 14/68 | -4.4 [-14.7, 4.4] | 4 | 7 | 0.5488 |
| sample_analytics | 0/12 | 0/12 | 0.0 [0.0, 0.0] | 0 | 0 | 1.0000 |
| sample_mflix | 0/1 | 0/1 | 0.0 [0.0, 0.0] | 0 | 0 | 1.0000 |

Of 22 ambiguous questions that changed from silent generation to a clarification request, 19 had references. Agreement changed from 9/19 to 5/19, with two gains and six losses. This subset is selected by observed behavior. It cannot identify a causal effect of clarification.

## Interaction and reported generation costs

| Cohort | Silent / ambiguous | Asked / clear | Unresolved | Turns | Usage responses | Tokens |
| --- | --- | --- | --- | --- | --- | --- |
| full 120b C0a | 38/38 | 0/62 | 0/100 | 0 | 100 | 243630 |
| full 120b C0b | 31/38 | 2/62 | 0/100 | 9 | 109 | 262824 |
| full 120b C2 | 10/38 | 13/62 | 3/100 | 41 | 103 | 248697 |
| matched 120b C0a | 10/10 | 0/15 | 0/25 | 0 | 25 | 59066 |
| matched 20b C0a | 10/10 | 0/15 | 0/25 | 0 | 25 | 61833 |
| matched 120b C0b | 10/10 | 0/15 | 0/25 | 0 | 25 | 58987 |
| matched 20b C0b | 4/10 | 0/15 | 0/25 | 6 | 31 | 75031 |
| matched 120b C2 | 5/10 | 0/15 | 0/25 | 5 | 25 | 58949 |
| matched 20b C2 | 1/10 | 0/15 | 0/25 | 9 | 29 | 69685 |

| Contrast | All paired IDs | Mean turn change [95% CI] | Mean token change [95% CI] | Mean response change [95% CI] |
| --- | --- | --- | --- | --- |
| full 120b C0b → 120b C2 | 100 | 0.32 [0.23, 0.42] | -141.3 [-272.7, -23.5] | -0.06 [-0.12, -0.01] |
| full 120b C0a → 120b C0b | 100 | 0.09 [0.04, 0.15] | 191.9 [83.1, 316.7] | 0.09 [0.04, 0.15] |
| full 120b C0a → 120b C2 | 100 | 0.41 [0.32, 0.51] | 50.7 [-84.4, 183.3] | 0.03 [-0.03, 0.09] |
| matched 120b C0b → 120b C2 | 25 | 0.20 [0.08, 0.36] | -1.5 [-34.7, 32.4] | 0.00 [0.00, 0.00] |
| matched 120b C0a → 120b C0b | 25 | 0.00 [0.00, 0.00] | -3.2 [-38.9, 34.8] | 0.00 [0.00, 0.00] |
| matched 120b C0a → 120b C2 | 25 | 0.20 [0.08, 0.36] | -4.7 [-45.6, 36.4] | 0.00 [0.00, 0.00] |
| matched 20b C0b → 20b C2 | 25 | 0.12 [-0.04, 0.28] | -213.8 [-498.1, -2.0] | -0.08 [-0.20, 0.00] |
| matched 20b C0a → 20b C0b | 25 | 0.24 [0.08, 0.40] | 527.9 [239.6, 862.9] | 0.24 [0.08, 0.40] |
| matched 20b C0a → 20b C2 | 25 | 0.36 [0.20, 0.56] | 314.1 [73.0, 599.1] | 0.16 [0.04, 0.32] |
| matched 120b C0a → 20b C0a | 25 | 0.00 [0.00, 0.00] | 110.7 [37.3, 197.9] | 0.00 [0.00, 0.00] |
| matched 120b C0b → 20b C0b | 25 | 0.24 [0.08, 0.40] | 641.8 [306.4, 1029.7] | 0.24 [0.08, 0.40] |
| matched 120b C2 → 20b C2 | 25 | 0.16 [0.04, 0.32] | 429.4 [131.7, 779.0] | 0.16 [0.04, 0.32] |

Across all 100 questions, reported generation tokens decreased by 141.3 per question. Restricting to 81 eligible pairs gives -23.8 [-115.0, 62.0] tokens and 0.25 [0.15, 0.35] turns. Only usage-bearing generation responses are counted. Probes, failed attempts and other provider costs are unavailable. Clarifications were simulated.

## Clarification source and final verifier status

The two breakdowns overlap. Each lists observed groups only. Unchecked includes requests without a generated pipeline. Fewer than ten eligible questions is flagged as sparse for display. Selection into checking or clarification depends on the pipeline and request.

| Cohort | Grouping | Value | All IDs | Agreement | Disagree | Indeterminate | Sparse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| full 120b C0a | source | none | 100 | 23/81 | 4 | 54 |  |
| full 120b C0a | verifier | unchecked | 100 | 23/81 | 4 | 54 |  |
| full 120b C0b | source | none | 91 | 17/74 | 6 | 51 |  |
| full 120b C0b | source | llm | 9 | 0/7 | 7 | 0 | yes |
| full 120b C0b | verifier | unchecked | 100 | 17/81 | 13 | 51 |  |
| full 120b C2 | source | gate | 35 | 7/21 | 14 | 0 |  |
| full 120b C2 | source | none | 59 | 7/54 | 3 | 44 |  |
| full 120b C2 | source | llm | 6 | 0/6 | 6 | 0 | yes |
| full 120b C2 | verifier | compliant | 24 | 4/24 | 20 | 0 |  |
| full 120b C2 | verifier | unchecked | 75 | 9/56 | 3 | 44 |  |
| full 120b C2 | verifier | flagged | 1 | 1/1 | 0 | 0 | yes |
| matched 120b C0a | source | none | 25 | 7/25 | 1 | 17 |  |
| matched 120b C0a | verifier | unchecked | 25 | 7/25 | 1 | 17 |  |
| matched 20b C0a | source | none | 25 | 7/25 | 3 | 15 |  |
| matched 20b C0a | verifier | unchecked | 25 | 7/25 | 3 | 15 |  |
| matched 120b C0b | source | none | 25 | 6/25 | 2 | 17 |  |
| matched 120b C0b | verifier | unchecked | 25 | 6/25 | 2 | 17 |  |
| matched 20b C0b | source | none | 19 | 5/19 | 1 | 13 |  |
| matched 20b C0b | source | llm | 6 | 0/6 | 6 | 0 | yes |
| matched 20b C0b | verifier | unchecked | 25 | 5/25 | 7 | 13 |  |
| matched 120b C2 | source | gate | 5 | 0/5 | 5 | 0 | yes |
| matched 120b C2 | source | none | 20 | 4/20 | 1 | 15 |  |
| matched 120b C2 | verifier | compliant | 5 | 0/5 | 5 | 0 | yes |
| matched 120b C2 | verifier | unchecked | 20 | 4/20 | 1 | 15 |  |
| matched 20b C2 | source | gate | 5 | 0/5 | 5 | 0 | yes |
| matched 20b C2 | source | llm | 4 | 0/4 | 4 | 0 | yes |
| matched 20b C2 | source | none | 16 | 4/16 | 1 | 11 |  |
| matched 20b C2 | verifier | flagged | 4 | 0/4 | 4 | 0 | yes |
| matched 20b C2 | verifier | compliant | 5 | 0/5 | 5 | 0 | yes |
| matched 20b C2 | verifier | unchecked | 16 | 4/16 | 1 | 11 |  |

Among 120B C2 questions, 5/25 checked pipelines agreed, including 4/24 compliant and the one flagged case. Among eligible unchecked questions, 9/56 agreed. A verifier verdict concerns interpretation compliance and cannot substitute for result comparison.

## Reproduction

From the parent execution-correctness directory run `node metrics.cjs`, `node paired.cjs`, `node report.cjs` and `node --test analysis.test.cjs`. The first three commands verify saved outputs by default. Use --write only for initial creation in a fresh reproduction. [Question rows](questions.jsonl), [metrics](metrics.json) and [paired estimates](paired.json) include the underlying counts, transitions, costs and subgroup results.
