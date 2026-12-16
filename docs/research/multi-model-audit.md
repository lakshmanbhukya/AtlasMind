# Phase 20 exploratory model audit

Completed on 15 December 2026 using the saved records. Each complete artifact covers the same 25 distinct `sample_supplies` questions in C0a, C0b and C2, with 75 unique condition–query pairs per artifact. The sample has 10 annotated ambiguous questions, split evenly between lexical and paraphrase cases, and 15 clear questions. C0a generates directly, C0b allows model-led clarification, and C2 enables the AtlasMind gate. The legacy evaluator uses a one-turn simulator and the original hidden intentions. [Balanced sample](../../eval2/benchmark/balanced_sample.jsonl) · [Comparison runner](../../eval2/runners/run_benchmark_comparison.js) · [Condition implementation](../../eval2/runners/run_fair_comparison.js)

| Saved run | Pipeline-check passes C0a / C0b / C2 (out of 25 each) | Silent assumptions C0a / C0b / C2 (out of 10 ambiguous each) | Unresolved C0a / C0b / C2 (out of 25 each) | Mean turns C0a / C0b / C2 |
| --- | ---: | ---: | ---: | ---: |
| [Muse Ember via OpenRouter](../../models/muse-ember-1.1/results/fair_comparison_records.jsonl) | 24 / 25 / 24 | 10 / 10 / 4 | 0 / 0 / 1 | 0.00 / 0.00 / 0.24 |
| [Nemotron via NVIDIA NIM, original](../../models/nemotron-3-ultra-550b-a55b/results/nim/fair_comparison_records.jsonl) | 22 / 18 / 20 | 10 / 3 / 0 | 0 / 7 / 5 | 0.00 / 0.28 / 0.40 |
| [Nemotron via NVIDIA NIM, targeted schema-field rerun](../../models/nemotron-3-ultra-550b-a55b/results/nim/schema-fields/fair_comparison_records.jsonl) | 22 / 24 / 23 | 10 / 4 / 0 | 0 / 0 / 0 | 0.00 / 0.24 / 0.40 |
| [GPT Sol 6.2 chat-authored replay](../../models/chat-exploratory/results/fair_comparison_records.jsonl) | 23 / 24 / 24 | 10 / 1 / 0 | 0 / 0 / 0 | 0.00 / 0.36 / 0.40 |

Every artifact recorded zero unnecessary clarifications on the 15 clear queries in each condition. Muse's C2 requested six clarifications and left `supplies-0088` unresolved. The original Nemotron C0b requested seven clarifications and left all seven unresolved. Its C2 requested ten clarifications and left the five model-sourced cases unresolved. Report the unresolved counts alongside silent assumptions and turns.

## Provider settings and exclusions

| Run | Recorded provider and requested settings |
| --- | --- |
| Muse Ember | OpenRouter with `meta/muse-ember-1.1:free`, low reasoning effort and JSON object mode |
| Nemotron original and targeted rerun | Direct NVIDIA NIM with `nvidia/nemotron-3-ultra-550b-a55b`, medium reasoning effort and raw JSON instructions |
| GPT Sol 6.2 chat-authored replay | Model identified by the project owner. Responses were authored together in shared chat context and reused across conditions where applicable. Inference token usage and latency were unmeasured. |

Both API runs requested temperature 0.1, top-p 1 and a 4,096-token cap. These are settings recorded in the runner and run notes. The result rows omit per-request settings, full prompts and served model revisions. Keep cross-provider comparisons exploratory and avoid pooling the repeated questions. Use the [matched GPT-OSS extension](phase19-model-comparison.md) for the comparison under the frozen camera-ready protocol. That study's pipeline outcomes and scoring evidence differ from this legacy check. [API runner](../../models/run.js) · [Model run notes](../../models/README.md#comparison-protocol) · [Chat replay notes](../../models/chat-exploratory/README.md)

Nemotron's OpenRouter pilot produced one record with default reasoning and a 2,048-token cap. The later OpenRouter comparison attempts timed out or returned an empty completion. An initial direct NIM attempt returned HTTP 403. The complete NIM results are the records used above. GLM had zero scored records after rate-limit and daily-allowance failures. Its evaluation is deferred. [Nemotron attempts](../../models/nemotron-3-ultra-550b-a55b/results/attempts.md) · [GLM attempts](../../models/glm-5.3/results/attempts.md)

On 15 December, a second GLM attempt authenticated to OpenRouter and started C0a. OpenRouter returned HTTP 429 from an upstream provider on the first question after the runner retried. The account reported 50 of 50 free requests available both before and after the attempt. The [GLM checkpoint](../../models/glm-5.3/results/fair_comparison_records.jsonl) still contains zero scored records.

## Gemini Hydrogen through Antigravity

Gemini 4 Hydrogen is the exploratory replacement for GLM. The [Antigravity runner](../../models/run-agy.js) defaults to `gemini-4-hydrogen-medium` and uses the account already signed in to `agy`. The account listed all four Hydrogen variants, and CLI 1.5.27 passed a synthetic JSON smoke test with Medium. The scored run used CLI 1.5.31. Use the signed-in subscription quota with AI credit overages disabled for the session. [Run metadata](../../models/antigravity/gemini-4-hydrogen-medium/results/run-metadata.json) · [Headless CLI documentation](https://antigravity.google/docs/cli/headless/) · [AI credit settings](https://antigravity.google/docs/cli/credits/)

From the repository root:

```powershell
agy models
agy usage
node models/run-agy.js --smoke
node models/run-agy.js
node eval2/camera_ready/verification/auditModelExperiments.js
```

The benchmark uses the same balanced sample, conditions, one-turn simulator and legacy scorer. Each generation starts an isolated headless conversation in an empty scratch directory with file, terminal, URL and MCP actions denied. The adapter passes the evaluator's system instructions and user question as one CLI prompt and rejects responses that attempt a tool call or delegate. The Antigravity agent prompt, CLI context, usage accounting and model decoding differ from the API providers. The CLI chooses generation settings beyond the pinned model variant. Report any results as exploratory.

Use one run per model at a time. The runner stores metadata and results under `models/antigravity/<model>/results/` and records one outcome per condition and question. Rerun the same command to resume after quota refresh. A completed run contains 75 records. The smoke test is synthetic and writes no scored records.

### Verified Hydrogen Medium results

The 15 December 2026 run completed all 75 unique condition–query pairs. Each condition covered the same 25 IDs, with 10 ambiguous and 15 clear questions. The offline audit reproduced all 75 saved flags and verified that the run metadata matched the current input fingerprints.

| Condition | Pipeline-check passes (out of 25) | Silent assumptions (out of 10 ambiguous) | Unnecessary clarification (out of 15 clear) | Unresolved (out of 25) | Mean turns |
| --- | ---: | ---: | ---: | ---: | ---: |
| C0a | 24 | 10 | 0 | 0 | 0.00 |
| C0b | 23 | 9 | 0 | 0 | 0.04 |
| C2 | 24 | 5 | 0 | 0 | 0.20 |

All 75 records returned pipelines. C2 reduced silent assumptions from nine to five on the same 10 ambiguous cases compared with C0b. Execution equivalence remains unmeasured. [Saved records](../../models/antigravity/gemini-4-hydrogen-medium/results/fair_comparison_records.jsonl) · [Run summary](../../models/antigravity/gemini-4-hydrogen-medium/results/fair_comparison_summary.json)

## Targeted Nemotron rerun and scorer limits

The rerun retained 63 original records unchanged and replaced the 12 whose original clarification came from the model, seven in C0b and five in C2. All 12 were originally unresolved. The rerun restarted each question from its initial prompt and passed the intended schema field in structured clarification when the model asked again. All 12 finished with pipelines, and nine passed the legacy checks. C0b `supplies-0067` generated a pipeline without asking on the rerun, raising the C0b silent-assumption count from three to four. Changes in the initial model response and the simulator both contribute to the observed differences. [Rerun notes](../../models/README.md#nemotron-schema-field-rerun) · [Revised records](../../models/nemotron-3-ultra-550b-a55b/results/nim/schema-fields/fair_comparison_records.jsonl)

The legacy harness scores ambiguous pipelines with the interpretation verifier and checks clear pipelines with string criteria. Only five of the 15 clear questions in this sample have query-specific checks. The other ten pass that check with any nonempty pipeline. For revised Nemotron C0b `supplies-0088` and C2 `supplies-0089` and `supplies-0094`, the checker rejected sorting by `totalRevenue` even though each pipeline aggregates intermediate revenue computed from price and quantity. In the chat replay, `supplies-0007` failed because the pipeline used `notepad` and the checker requires the literal `notepads`. Keep the recorded scores. The mock database returns empty result arrays, so execution equivalence and actual result correctness remain unmeasured. [Clear-query checker](../../eval2/runners/referencePipelines.js) · [Metric verifier](../../server/src/services/interpretationComplianceVerifier.js) · [Legacy mock](../../eval2/runners/run_fair_comparison.js)

From the repository root, run `node eval2/camera_ready/verification/auditModelExperiments.js` to verify coverage and labels, reproduce summary counts, replay the current checks, and list the 12 replacement IDs. The recheck reproduced all 300 saved pipeline-check flags across the four complete artifacts, including the carried-forward Nemotron records. The audit reads the saved evidence and makes no inference calls. [Offline audit script](../../eval2/camera_ready/verification/auditModelExperiments.js)
