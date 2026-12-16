# GPT-OSS 20B comparison on the balanced sample

Phase 19 uses the 25 frozen `sample_supplies` questions in the [balanced sample](../../eval2/benchmark/balanced_sample.jsonl), with 10 annotator-labeled ambiguous and 15 clear questions. The [launcher](../../eval2/camera_ready/verification/runPhase19.js) joins by ID to the 100-question extension cohort and verifies text, dataset, scope and final ambiguity label. Sixteen legacy `labelerB` metadata fields differ between the files. Scoring and the simulator use the reconciled extension inputs. The launcher slices the existing runner at five verified offsets. The generation and scoring files retain their frozen fingerprints.

Both models use the official Groq API, temperature 0.1, top-p 1, a 2,048-token output cap, the fixed example bank and the frozen 14 December 2026 prompt date. C0a generates directly, C0b can request one simulated clarification, and C2 adds the extended gate and verifier with the same clarification budget. The request leaves seed and reasoning effort unspecified. The [frozen settings](pilot.md#scored-protocol-frozen-on-15-december-2026) define the capability probe and the same fallback prompt for both models. Actual response formats are counted from recorded generation diagnostics.

The 20B run uses the [second pacing amendment](../../eval2/camera_ready/groq-pacing-amendment-v2.json), with 10 requests per minute, a 195,000-token notice and a 200,000-token local reservation stop. The 120B source checkpoints span the original pacing and the documented continuation amendments. Wall time includes local waits and provider retries, so differences are descriptive. Reported generation tokens exclude probes and unsuccessful transport attempts.

Run from the repository root. The launcher keeps a single process across slices and conditions. Restarting it resumes the existing checkpoints and skips recorded outcomes.

```powershell
node eval2/camera_ready/verification/runPhase19.js --check
node eval2/camera_ready/verification/runPhase19.js
node eval2/camera_ready/verification/auditPhase19.js --write
```

The audit reads the 20B checkpoints and joins completed records to the same IDs in the 120B checkpoints within each condition. Its [summary](../../eval2/camera_ready/results/20b-matched-summary.json) records the actual matched IDs, missing IDs and failed attempts. Pipeline generation, pipeline shape and fixed-data execution are separate outcomes. A shape difference can occur with an equivalent pipeline. The run uses a mock database, so fixed-data execution equivalence remains unscored.

## 15 December checkpoint

Groq's authenticated catalog confirmed GPT-OSS 20B access. The first run saved 71 outcomes and reported 196,348 tokens across 81 generation responses. The 195,000-token notice fired. The next C2 reservation would have reached the 200,000-token local stop, so it ended before a generation request. The runner retained the failed attempt.

The operator authorized one continuation for `supplies-0004` through `supplies-0007` with the local 20B daily reservation stop disabled. The [continuation amendment](../../eval2/camera_ready/phase19-provider-quota-amendment.json) retained the request limit, usage ledger, notice and Groq's provider limits. The separate checkpoint saved four pipelines and 10,201 reported generation tokens with zero new failed attempts. The default local settings were restored after the run. Total 20B generation usage was 206,549 reported tokens across 85 responses.

## Final matched comparison

| Condition | Matched IDs, ambiguous / clear | Pipelines 120B / 20B | Ambiguous with no clarification 120B / 20B | Clear with clarification 120B / 20B | Total turns 120B / 20B | Reported generation tokens 120B / 20B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C0a | 25, 10 / 15 | 25 / 25 | 10 / 10 | 0 / 0 | 0 / 0 | 59,066 / 61,833 |
| C0b | 25, 10 / 15 | 25 / 25 | 10 / 4 | 0 / 0 | 0 / 6 | 58,987 / 75,031 |
| C2 | 25, 10 / 15 | 25 / 25 | 5 / 1 | 0 / 0 | 5 / 9 | 58,949 / 69,685 |

All counted responses used raw JSON prompting. Both models produced pipelines for all 25 questions in each condition. On the same 10 ambiguous cases, 20B requested clarification more often than 120B in C0b and C2. Neither model requested clarification on the 15 clear cases in any condition. In C2 the verifier flagged four of the nine checked 20B pipelines and none of the five checked 120B pipelines. Those verdicts do not measure execution equivalence. [Matched audit](../../eval2/camera_ready/results/20b-matched-summary.json)
