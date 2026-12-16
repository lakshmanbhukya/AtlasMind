# Phase 29 evidence for the Springer draft

[Manuscript](../../manuscript/main.tex)

## Historical results, Tables 2–4

The [historical audit](artifact-audit.md) identifies the original files and unresolved discrepancies. The [100-question traces](../../eval2/results/e2e_raw.jsonl) distinguish 22 ambiguous and 37 clear gate prompts from three additional model prompts on clear requests. This corrects the earlier 19/40 attribution while preserving 59 gate prompts and 40 clear interruptions. The 26/62 historical ablation lacks a recoverable trace. Do not substitute the later 13/62. The 14.61 microsecond baseline timing is also unverified.

The ten corrected checks and [uniform comparison](../../eval2/results/fair_comparison_summary.json) assess pipelines. The mock runner cannot establish execution agreement. The separate independent replay offered free text on three of five absent metrics and recorded no selections. The [safety audit](security-evaluation.md) splits the [saved cases](../../eval2/results/safety_eval_results.jsonl) into 247 pipelines, 12 names and five approval checks.

## Frozen extension, Table 5 and Section 5

| Claim | Evidence |
| --- | --- |
| Eligibility, strict comparison, paired uncertainty and missing identity | [Protocol](../../eval2/camera_ready/results/execution-correctness/protocol.md), [manifest](../../eval2/camera_ready/results/execution-correctness/run-001/manifest.json), [paired counts](../../eval2/camera_ready/results/execution-correctness/run-001/paired.json), [analysis](../../eval2/camera_ready/results/execution-correctness/run-001/analysis.md) |
| Six losses with extra products, post hoc length and identity rules, additional fixtures | [Case review](../../eval2/camera_ready/results/execution-correctness/run-001/disagreement-review.md), [transitions](../../eval2/camera_ready/results/execution-sensitivity/run-001/transitions.csv), [paired estimates](../../eval2/camera_ready/results/execution-sensitivity/run-001/paired.json), [fixture review](../../eval2/camera_ready/results/execution-sensitivity/run-001/fixtures/review.md) |
| Interaction costs, verifier coverage and overlapping 25-question model comparison | [Generation analysis](../../eval2/camera_ready/results/analysis/summary.json), [question records](../../eval2/camera_ready/results/execution-correctness/run-001/questions.jsonl), [statistical methods](statistical-analysis.md) |
| Offline sensitivity and controlled ablation | [Proximity](../../eval2/camera_ready/results/proximity/summary.json), [document sampling](../../eval2/camera_ready/results/schema-sampling/summary-v1.json), [contextual rules](../../eval2/camera_ready/results/semantic/summary.json), [verifier cases](../../eval2/camera_ready/results/verifier-ablation/pilot.json) |

The recount used 375 distinct model, condition and question combinations. Restricting the 120B replay to the same 81 approved IDs per condition gave 23, 17 and 14 strict matches in C0a, C0b and C2. Prefix scoring gave 23, 22 and 31. The identity rule added none. Requiring all four datasets under strict scoring gave 23, 16 and 14. The exact two-sided tests reproduced 0.5488 for strict agreement and 0.00000572 for silence. No new inference or participant data entered the draft.
