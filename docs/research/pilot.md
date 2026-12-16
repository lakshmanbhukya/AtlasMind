# Phase 15 pilot and protocol freeze

The [pilot input](../../eval2/camera_ready/benchmark/pilot-v1.json) contains five author-defined development questions across the three benchmark databases. It covers a lexical gate trigger, a paraphrase without a gate trigger, an explicit transaction-bucket ranking, a collocation and a plain filter. The two ambiguous questions have scripted interpretations for the same one-turn simulator used by the scored runner. The pilot IDs and normalized query texts were checked against the gate benchmark, 100-query set, independent set, balanced comparison and frozen few-shot examples.

`--pilot` selects the five-query cohort. Each condition writes a separate checkpoint with a cohort fingerprint. A scored runner cannot resume a pilot checkpoint. Pilot rows carry `development_pilot` for both scoring fields. `--prompt-date` pins the date inserted in model prompts across all three conditions and is checked on resume. [Runner](../../eval2/camera_ready/run.js) · [Checkpoint format](resumable-runner.md)

## Live pilot

Use the project credential in `server/.env` or the environment. The separate local `eval2/models.json` controls quota pacing and is fingerprinted in each checkpoint. Keep it and the prompt date fixed throughout the pilot. From the repository root, run the conditions sequentially. [Groq budget](model-budget.md)

```powershell
$pilotPromptDate = '2026-12-14'
foreach ($condition in 'C0a', 'C0b', 'C2') {
    $checkpoint = "eval2/camera_ready/results/pilot-120b-$($condition.ToLowerInvariant()).sqlite"
    node eval2/camera_ready/run.js --pilot --model openai/gpt-oss-120b --condition $condition --prompt-date $pilotPromptDate --output $checkpoint
    if ($LASTEXITCODE -ne 0) { break }
}
```

To resume a condition, repeat its command with the same settings, output file and `--resume`. The local runner records timeouts and provider errors separately. Once the three conditions have run, read the 15 records with the audit command.

```powershell
node eval2/camera_ready/verification/auditPilot.js
```

The read-only audit reports missing IDs, failed attempts, outcome types, clarification, example IDs, gate and verifier diagnostics, validation status, reported token usage and timings. Exit code 2 signals missing records or inconsistent checkpoint settings. It verifies cohort membership and matching fingerprints. [Audit script](../../eval2/camera_ready/verification/auditPilot.js)

## Live audit findings

The audit passed with five outcomes per condition, matching settings and no missing IDs. Both scoring fields marked every record `development_pilot`. All 15 final pipelines passed the runner's validation. The pilot skipped MongoDB execution, so the audit establishes pipeline validation and protocol behavior. [Saved audit](../../eval2/camera_ready/results/pilot-120b-audit.json)

| Condition | Validated pipelines | Simulated replies | Generation calls with usage | Prompt tokens | Completion tokens | Total tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C0a | 5 | 0 | 5 | 10,401 | 3,308 | 13,709 |
| C0b | 5 | 1 | 6 | 12,772 | 3,362 | 16,134 |
| C2 | 5 | 2 | 6 | 12,783 | 3,458 | 16,241 |
| Total | 15 | 3 | 17 | 35,956 | 10,128 | 46,084 |

- On the lexical query (`pilot-v1-01`), C2 offered the intended metric through its gate before a model call. On the paraphrase (`pilot-v1-02`), C2's gate had no trigger. The model asked an open-ended question in both C0b and C2. C2 checked both clarified final pipelines for interpretation compliance and accepted both. Each generation used the expected two examples for its dataset and collection.
- All 17 reported generations used `openai/gpt-oss-120b` and the raw-JSON prompt path. The largest request used 3,052 tokens. End-to-end record times ranged from 2.2 to 119.7 seconds, including local pacing and any follow-up. Generation diagnostics recorded zero application retries. Exact transport attempts and probe usage require provider logs.
- The C0a checkpoint preserves the initial connection failure and the HTTP 401 on `pilot-v1-01`. The same checkpoint completed all five IDs after the key update. Each ID has one completed outcome. [Revised quota schedule](model-budget.md#scored-run-schedule)

## Scored protocol frozen on 15 December 2026

The freeze reuses the pilot's runner and prompt date of **2026-12-14**. The manifest records normalized SHA-256 fingerprints for the runner, prompts, schema snapshot, scored IDs, reference manifest, scorer, examples, lockfile and local model configuration. It also identifies and fingerprints the pilot audit and Phase 19 balanced input. Use the manifest as the reference when checking the identity embedded in each scored checkpoint. [Protocol freeze manifest](../../eval2/camera_ready/protocol-freeze-v1.json)

| Item | Frozen setting |
| --- | --- |
| Study inputs | Phase 16–18 use the 100 frozen questions across `sample_supplies`, `sample_mflix` and `sample_analytics` (38 ambiguous, 62 clear). Phase 19 uses the existing 25-question supplies sample (10 ambiguous, 15 clear), with identical IDs and texts in the 100-question set. |
| Conditions | C0a generates a final query directly. C0b allows model clarification. C2 enables the extended gate with inclusive proximity threshold 3 and the interpretation verifier. C0b and C2 share the same single-reply simulator and approved intentions. Replies are simulated. |
| Prompt and examples | Pinned prompt date, frozen schema snapshot and example bank `camera-ready-few-shot-v1`. All conditions select up to three examples by dataset and collection from the fixed bank. Memory writes are disabled. |
| Model and decoding | Official Groq API, strict model selection, `openai/gpt-oss-120b` for the main run and `openai/gpt-oss-20b` for Phase 19. Temperature 0.1, top-p 1, max tokens 2,048 and 240-second deadline per record. The runner supplies no seed or reasoning-effort override. Keep the capability-probe behavior and record the actual response-format path, including any 20B difference. |
| Runtime and scoring | Node.js v24.17.0, Groq SDK 0.12.0 and the frozen lockfile. The live runner validates pipelines and records reference-shape status. Execution equivalence requires separate paired results on the fixed MongoDB data. Retain manifest exclusions and missing responses with their reasons. |

Start scored checkpoints with explicit `--prompt-date 2026-12-14` and `--timeout-ms 240000`, with a separate file per model, condition and configuration. Omit `--pilot`. Resume with the same settings and checkpoint identity. The current runner slices the 100-question set by offset and limit. Phase 19 needs selection or an explicit offset mapping for the frozen 25 IDs before it launches. [Resumable runner](resumable-runner.md) · [Scoring rules](correctness-scoring.md)

The [current pacing amendment](../../eval2/camera_ready/groq-pacing-amendment-v2.json) applies to the remaining scored queries. It removes the local token-per-minute throttle and keeps the 10-request-per-minute cap, the 200,000-token reservation stop, the 195,000-token notice, and the original generation and scoring settings. Use the amended configuration and a separate checkpoint identity when continuing from an earlier checkpoint.

## Offline verification

The runner tests generated all 15 checkpoint rows through the real engine with mocked Groq responses, inspected outbound prompts, example retrieval, simulated replies, usage and timings, and verified resume after two records in each condition. The tests cover both clarification routes, `Other` for a missing metric, the shared prompt date, and exclusion from scoring. The live audit stores request diagnostics and fingerprints. Full outbound prompt inspection comes from these offline tests. [Runner tests](../../server/src/__tests__/cameraReadyRunner.test.js)
