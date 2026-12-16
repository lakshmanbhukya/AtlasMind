# Offline diagnostics

Strict agreement was 14/81 for C2 and 17/81 for C0b. All checks below reuse known cases. [Per-candidate evidence](verifier.jsonl) · [Tables, controls and flag IDs](diagnostics.json) · [Gate decisions](gate.jsonl)

## What the verifier checked

Among 81 eligible 120B C2 questions, 25 were checked. The checked row includes both verdicts. Entries give agreement / disagreement / indeterminate / failed on A/B.

| Verdict | S0 | S1 | S2 | S3 |
| --- | --- | --- | --- | --- |
| Checked | 5/20/0/0 | 22/0/3/0 | 5/20/0/0 | 22/0/3/0 |
| Compliant | 4/20/0/0 | 21/0/3/0 | 4/20/0/0 | 21/0/3/0 |
| Flagged | 1/0/0/0 | 1/0/0/0 | 1/0/0/0 | 1/0/0/0 |
| Unchecked | 9/3/43/1 | 9/9/37/1 | 9/9/37/1 | 9/9/37/1 |

On supplies-0100 the original verifier flagged a sort on totalRevenue. The stored pipeline multiplies price and quantity into lineRevenue, then sums that field by item name. The offline tracer follows both steps. All four fixtures support the result. Among compliant cases, 17 strict disagreements become prefix matches. Three still lack sufficient mapping. The reference default ten, receipt projection and occurrence indices were outside the original metric check. A compliant verdict cannot resolve them. On unchecked supplies-0043 grouping by name discards the individual item. On supplies-0015 the C2 result omits receipt identity. Neither was a checked metric violation.

| Prototype check | 120B C2 new flags | Abstentions | Clean control false alarms | Targeted fault caught |
| --- | ---: | ---: | ---: | ---: |
| Metric lineage | 9 | 9 | 0/1 | 1/1 |
| Grain | 13 | 0 | 0/1 | 1/1 |
| Preserved keys | 44 | 4 | 0/1 | 1/1 |
| Count | 0 | 0 | 0/1 | 1/1 |
| Combined | 47 | 4 | 0/1 | 4/4 |

Flags overlap. Fourteen membership cases have no metric or requested limit. All 37 unspecified counts are advisory. The grain control groups away individual keys, so key provenance abstains. A separate incomplete control causes metric and count abstentions. The tracer handles common direct aliases, sums and products heuristically. It can miss conversions and complex expressions. These counts identify review candidates. Real error and false-alarm rates, precision and recall await independent labels.

## Ambiguity detection

The [Phase 22 script](../../../verification/semanticInvestigation.js) reproduced the archived decisions on 330 questions. Gate scoring excludes 12 temporal cases. We retained its 105 supplies development and 213 analytics/movie evaluation cases. No fresh split or independent holdout was created. We saw the evaluation misses before writing the further rules. These extend prominence and unspecified interval patterns and suppress some contextual requests with explicit fields or boundaries. They preserve all default extended-gate requests. Synthetic near-neighbors exercise explicit quantities, ratings and interval widths.

| Split and gate | Lexical | Paraphrase | Grain | Clear interrupted |
| --- | ---: | ---: | ---: | ---: |
| Development extended | 15/15 | 0/7 | 0/3 | 13/80 |
| Development contextual | 15/15 | 7/7 | 3/3 | 13/80 |
| Development further | 15/15 | 5/7 | 3/3 | 13/80 |
| Evaluation extended | 23/23 | 0/19 | 0/2 | 22/169 |
| Evaluation contextual | 23/23 | 13/19 | 0/2 | 23/169 |
| Evaluation further | 23/23 | 15/19 | 2/2 | 25/169 |
| All extended | 38/38 | 0/26 | 0/5 | 35/249 |
| All contextual | 38/38 | 20/26 | 3/5 | 36/249 |
| All further | 38/38 | 20/26 | 5/5 | 38/249 |

The further rules recover both evaluation interval cases and two more paraphrases on balance, but lose two development paraphrases. The added clear interruptions relative to the extended gate involve impact or doing particularly well. Neither alternative meets the no-extra-interruption criterion. No deployment recommendation follows. Gate decisions alone cannot predict the 100-question simulator results.
