# Phase 13 verifier ablation pilot

The offline pilot used nine fixed ranking pipelines with author-defined expected outcomes. Four implement the intended interpretation and five do not. The frozen 100-query reference set was reviewed by the authors and checked on synthetic MongoDB fixtures. Independently reviewed outcomes for candidate pipelines remain unavailable. The rates below describe the nine controlled cases. They cannot estimate error rates on benchmark or production queries. [Pilot cases and label rationale](../../verification/verifierPilotCases.json) · [Ground-truth review](../../../../docs/research/reference-ground-truth.md)

| Condition | False acceptances (of 5) | False rejections (of 4) | Median batch mean per call (µs) |
| --- | ---: | ---: | ---: |
| Full verifier | 2 (40%) | 0 (0%) | 4.07 |
| Metric binding disabled | 3 (60%) | 0 (0%) | 3.75 |
| Sort direction disabled | 3 (60%) | 0 (0%) | 4.05 |
| Alias resolution disabled | 0 (0%) | 2 (50%) | 3.58 |

Disabling metric binding also accepted the wrong-field ranking. Disabling direction also accepted reversed order. Each condition still required a sort stage. Disabling alias resolution removed metric tracking through `$group`, `$addFields`, `$set` and `$project`, leaving direct-field matches available. That rejected both correct alias-based rankings and both incorrect grouped rankings in this fixture. The result reflects the loss of alias resolution for those pipelines. [Per-case decisions](pilot.json)

The full verifier accepted a totals-by-store pipeline for a request to rank products. It also accepted a product ranking whose accumulator receives an array because there was no `$unwind`. Unwind tracking sets a diagnostic flag. Group accumulators feed alias resolution, and there is no separate check of the group key or accumulator semantics. An array/grouping verdict ablation is therefore unavailable. In the application, the verifier records a compliance warning before pipeline validation. The rates here concern verifier verdicts only. [Verifier](../../../../server/src/services/interpretationComplianceVerifier.js) · [Request-path verification](../../../../docs/research/framework-verification.md)

The timing column uses 500 warmup passes and 16 measured batches per condition, each with 400 passes over the same cases. Batch order rotates across conditions. The measurements cover in-process verifier calls and loop overhead. Each condition's raw batch means and difference from the full verifier are in the artifact. This single-host microbenchmark gives no estimate of end-to-end latency. To print a fresh report, run `node eval2/camera_ready/verification/verifierAblation.js` from the repository root. [Runner](../../verification/verifierAblation.js) · [Recorded pilot](pilot.json)

To complete Phase 13, freeze candidate pipelines with query text and the clarified metric, obtain independent correctness judgments before revealing verifier verdicts, and resolve or report disagreements and excluded cases. Then report paired changes on that frozen cohort with the same three isolatable ablations and a separate note on grouping coverage.

## What the independent reviewer checks

For example, if a clarification says “rank products by total units sold,” a reviewer checks whether the pipeline groups by product, sums units and sorts in the requested direction. The same candidate then goes through the full verifier and versions with metric binding, sort direction or alias resolution disabled one at a time. Compare each version with the reviewer's label to see which check catches bad pipelines and which check rejects good ones. Alias resolution follows the requested metric through computed field names such as `totalUnits`.

Use frozen outputs from the scored run when available. Give the reviewer the original question, clarified intent, collection schema and candidate pipeline. Keep the model condition and verifier verdicts out of the review packet. Ask for **correct**, **incorrect**, or **uncertain** with a short rationale covering the metric, grouping grain, sort direction and any material filters. Use reviewed correct and incorrect cases as denominators and report uncertain cases separately. The nine author-labeled fixtures remain a separate controlled pilot.

## Prepare a packet from a scored checkpoint

From the repository root, select a completed five-query batch by its offset and give its packet a new label.

```powershell
node eval2/camera_ready/verification/prepareVerifierReview.js 120b-c0a.sqlite 5 review-002
```

The exporter verifies the checkpoint against the Phase 15 freeze. It includes the final pipelines with approved metric intents and records reasons for other outcomes in the internal provenance file. Give the independent reviewer only `review-packet.md`. Retain `internal-provenance.json` for the later join and keep it out of the review. C0a contributes control candidates that were generated before seeing a clarification. During review and offline ablation, assess those candidates against the recorded intended meaning. Identical pipelines for the same question and collection share a case ID across packets so the same candidate can use one review judgment. [Packet exporter](../../verification/prepareVerifierReview.js)

The first Phase 16 batch supplied five candidates for [review packet 001](review-001/review-packet.md). Independent labels are pending.

Run `node eval2/camera_ready/verification/syncPhase16Reviews.js` to export completed five-query review packets across the Phase 16 checkpoints. The workspace sync verifies that each recorded query occurs in only one checkpoint. It can also export the completed part of an interrupted batch with `--partial`. [Current pacing amendment](../../groq-pacing-amendment-v2.json) · [Packet sync](../../verification/syncPhase16Reviews.js)
