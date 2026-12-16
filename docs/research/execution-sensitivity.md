# Phase 25B · How scoring and fixtures affect execution agreement

**Strict agreement on A/B was 14/81 for C2 and 17/81 for C0b.** The paired difference was −3.7 percentage points (95% bootstrap interval −12.3 to +3.7, exact McNemar p = 0.5488). Ten questions agreed under both conditions, four gained agreement, seven lost it and 60 agreed under neither. This [Phase 25A result](execution-correctness.md) remains the primary comparison.

The direction reverses when a correct first ten can receive credit despite extra rows. Under that rule C2 agreed on 31/81 and C0b on 22/81. Additional verified identity paths produced no new successes. The evidence supports a difference in prefix agreement on these fixtures. It cannot establish better general query correctness.

[Tables](../../eval2/camera_ready/results/execution-sensitivity/run-001/tables-preview.pdf) · [Protocol](../../eval2/camera_ready/results/execution-sensitivity/run-001/protocol.md) · [Verification](../../eval2/camera_ready/results/execution-sensitivity/run-001/verification.md) · [Reproduction](../../eval2/camera_ready/results/execution-sensitivity/run-001/reproduce.md)

## What changed

All sensitivity analyses are post hoc. The earlier results and diagnoses were known. We kept the approved target fixed across conditions and classified [81 questions](../../eval2/camera_ready/results/execution-sensitivity/run-001/intent.jsonl) before computing revised scores. Only 37 plural rankings with a reference default of ten qualified. Fifteen explicit limits, 15 singular superlatives and 14 exhaustive receipt requests retained exact cardinality. No count was unclear or inapplicable. A simulated metric choice clarified the intended criterion without changing the approved target.

S0 follows the frozen comparator. S1 accepts a matching prefix in returned order, with exact metrics, full cutoff ties and no reuse. S2 requires strict length and permits additional lossless identity paths. S3 combines the two. Revised views retain visible contradictory evidence even if another field is missing, so the disagreement and indeterminate counts can change without a new success. Every rule applies equally to both models and all conditions. Each question must agree on every fixture in its set.

| A/B view | C0a successes | C0b A / D / I / F | C2 A / D / I / F | Gains / losses | Difference in points (95% CI) | Exact p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| S0 strict | 23 | 17 / 13 / 51 / 0 | 14 / 23 / 43 / 1 | 4 / 7 | −3.7 (−12.3, +3.7) | 0.5488 |
| S1 prefix | 23 | 22 / 18 / 41 / 0 | 31 / 9 / 40 / 1 | 10 / 1 | +11.1 (+3.7, +19.8) | 0.0117 |
| S2 mapping | 23 | 17 / 26 / 38 / 0 | 14 / 29 / 37 / 1 | 4 / 7 | −3.7 (−12.3, +3.7) | 0.5488 |
| S3 both | 23 | 22 / 19 / 40 / 0 | 31 / 9 / 40 / 1 | 10 / 1 | +11.1 (+3.7, +19.8) | 0.0117 |

A, D, I and F denote agreement, disagreement, indeterminate and execution failure. The original 44 C2 indeterminates include the one failure shown separately here. No eligible question was unresolved. The [metrics](../../eval2/camera_ready/results/execution-sensitivity/run-001/metrics.json) include Wilson intervals, overlapping reason counts within each outcome, determinate-only denominators and all 19 exclusion reasons. These 81 questions comprise 19 lexical, 16 paraphrase and 46 clear cases by human label. Two lexical templates were labeled clear. Supplies accounts for 68, analytics 12 and movies one.

### Why the sign changes

The 17 C2 and five C0b additional successes all came from count relaxation. No original A/B success was lost. Of seven strict C2 losses, supplies-0065, 0067, 0068, 0069, 0072 and 0076 returned the correct ten plus eight and became joint successes. The remaining loss, supplies-0015, lacked receipt identity under C2. Of four strict gains, supplies-0008, 0070 and 0095 remained gains while 0098 became a joint success. Seven other pairs became gains. The [transition ledger](../../eval2/camera_ready/results/execution-sensitivity/run-001/transitions.csv) and [paired ID lists](../../eval2/camera_ready/results/execution-sensitivity/run-001/paired.json) preserve every change.

The nine remaining A/B C2 disagreements under S3 include trade metric or ordering conflicts (analytics-0205 and 0217), identity or multiplicity conflicts (analytics-0209, supplies-0086 and 0094), item ranking conflicts (supplies-0029 and 0037) and cardinality discrepancies with literal date or decimal wrappers (supplies-0005 and 0014). The server rejected supplies-0009. No wrapper was repaired. Across both models, all conditions and four fixtures, 188 S1 fixture comparisons had extra rows. The full returned sequence agreed in 152, contradicted the ranking in eight and lacked evidence in 28. These are diagnostic reads, never additional questions.

### Harder fixtures

[Fixture controls](../../eval2/camera_ready/results/execution-sensitivity/run-001/fixtures/review.md) separate trade quantity from value, test cutoff ties and repeat qualifying lines within and across receipts. D exposed one A/B success under every rule. C0b unwound the envelopes in supplies-0015 and returned five lines for three receipts. Its A/B agreement therefore failed on D. The C2 output still lacked receipt identity. No other A/B success was contradicted by C or D.

On C/D and separately on all four fixtures, S0 and S2 gave 14 versus 16 (−2.5 points, 95% CI −9.9 to +4.9, four gains and six losses). S1 and S3 gave 31 versus 21 (+12.3, +6.2 to +19.8, ten gains and zero losses). C0a retained 23. A finite synthetic match cannot prove semantic equivalence.

### Uncertainty and overlap

The paired percentile bootstrap used 10,000 draws with seed 830 and shared question indices across conditions and views. The many two-sided exact tests are exploratory and unadjusted. Equal weighting of the 22 frozen target families gave −5.0 points under S0 and +7.8 under S1. A supplementary normalization of question wording yielded 74 families including seven repeated pairs. Equal weighting gave −3.4 and +12.2 points respectively.

Strict determinate-only agreement was 14/37 for C2 and 17/30 for C0b. S3 gave 31/40 and 22/41. These subsets differ between conditions. The original within-view uncertainty calculations allow all unresolved mappings in that view. A [supplementary bound](../../eval2/camera_ready/results/execution-sensitivity/run-001/sensitivity.json) also holds visible contradictions in the corresponding mapped view fixed. Strict C2 could then range from 14 to 51 successes and C0b from 17 to 55. Assigning opposite extremes gives −50.6 to +42.0 points. With prefixes the corresponding ranges are 31–71 and 22–62, giving −38.3 to +60.5 points. These are logical bounds, separate from sampling intervals.

On the same 25 supplies questions (10 ambiguous and 15 clear), strict C0a/C0b/C2 successes were 7/6/4 for 120B and 7/5/4 for 20B. With prefixes they were 7/6/9 and 8/11/13. This exploratory subset overlaps the main study. The [generation records](configuration.md) describe provider and run differences. No new inference was performed.

## Interaction and review

On the [frozen 100-question extension](statistical-analysis.md), C0b and extended-gate C2 had one simulated reply available. Silence fell from 31/38 to 10/38 entirely on lexical cases. Paraphrase silence remained 10/16. Unnecessary requests rose from 2/62 to 13/62, turns from 9 to 41 and unresolved requests from zero to three. Among 22 silent-to-asked pairs, 19 had approved references. S0 gained two and lost six there. S1 gained nine and lost none. Scoring changes cannot change the interaction history. Reported generation usage was 262,824 tokens from 109 responses versus 248,697 from 103. Probes and failed attempts are outside coverage.

The [offline diagnostics](../../eval2/camera_ready/results/execution-sensitivity/run-001/diagnostics.md) show the trade-off between detecting more unspecified intervals and interrupting clear requests. No new gate met the interruption criterion. [Review preparation](../../eval2/camera_ready/results/execution-sensitivity/run-001/review/rubric.md) covers 243 shuffled packets. Two independent reviewers have yet to label them. No adjudication, human agreement, verifier accuracy or participant satisfaction is claimed.

The [accepted study](accepted-baseline.md) remains separate. It had 330 annotated and 318 gate-scored questions. Its 100-question baseline-gate C2 without the verifier reduced silent assumptions from 25/38 to 7/38. Its separate 25-question uniform-simulator comparison concerned pipeline checks. Neither cohort contributes additional observations here.
