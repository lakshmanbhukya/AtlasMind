# Benchmark models

Checked on 2026-12-14 against the [OpenRouter catalog](https://openrouter.ai/api/v1/models). All three endpoints list zero input and output token charges. Free requests are rate limited.

| OpenRouter API ID | Context (tokens) | Results directory |
| --- | ---: | --- |
| [`meta/muse-ember-1.1:free`](https://openrouter.ai/meta/muse-ember-1.1:free) | 1,048,576 | [muse-ember-1.1/results](muse-ember-1.1/results/) |
| [`z-ai/glm-5.3:free`](https://openrouter.ai/z-ai/glm-5.3:free) | 1,048,576 | [glm-5.3/results](glm-5.3/results/) |
| [`nvidia/nemotron-3-ultra-550b-a55b:free`](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free) | 1,000,000 | [nemotron-3-ultra-550b-a55b/results](nemotron-3-ultra-550b-a55b/results/) |

## Run or resume Nemotron through NVIDIA NIM

With Node.js 24 and the server dependencies installed, set `NVIDIA_API_KEY` in the ignored `server/.env` or the process environment. From the repository root, run `node models/run.js --nim`. This mode contacts only [NVIDIA NIM](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/apireference) for inference and skips OpenRouter's quota check.

The direct model ID is `nvidia/nemotron-3-ultra-550b-a55b`. The runner uses the same 25 questions and three configurations described below. It requests medium reasoning effort, NVIDIA's lowest enabled setting, with a 4,096-token cap. Record this provider and reasoning difference when comparing runs. The runner creates `nemotron-3-ultra-550b-a55b/results/nim/` for its records and summary. Repeat the same command to resume.

### Nemotron schema field rerun

Use the [revised records](nemotron-3-ultra-550b-a55b/results/nim/schema-fields/fair_comparison_records.jsonl) and [revised summary](nemotron-3-ultra-550b-a55b/results/nim/schema-fields/fair_comparison_summary.json) for the targeted analysis. The parent directory preserves the original run. Resume the revised checkpoint with `node models/run.js --nim-schema-fields`. An empty directory starts a full run.

The revised checkpoint retained the 63 original records where `clarificationSource` was not `llm`. The remaining 12 cases (seven C0b, five C2) ran again from the initial question. Join records by configuration and query ID, since the reruns appear at the end. The simulator now sends the intended schema field as the structured answer, preserving the human-readable interpretation separately. The same one-turn budget and pipeline scorer apply.

This is a targeted rerun. The model can change its initial answer, as it did for C0b `supplies-0067`, which no longer asked for clarification. The score change cannot be attributed entirely to the simulator. For C0b `supplies-0088` and C2 `supplies-0089` and `supplies-0094`, the scorer rejected sorting by `totalRevenue` even though each pipeline sums an intermediate `itemRevenue` computed from price and quantity. The automated scores are retained for consistency.

## Run or resume through OpenRouter

Use Node.js 24 with the server dependencies installed. Set `OPENROUTER_API_KEY` in the ignored `server/.env` or the process environment. From the repository root, run all three models or specify one or more full IDs.

```sh
node models/run.js
node models/run.js z-ai/glm-5.3:free
```

The runner checks the [daily free request allowance](https://openrouter.ai/docs/api/reference/limits). It appends each completed evaluation to the model's `results/fair_comparison_records.jsonl`. Rerun the same command after a quota reset or provider failure. Use only one runner at a time. The summary appears in `fair_comparison_summary.json` after all 75 records for that model are present. Keep the Nemotron pilot file separate from the comparison.

## Comparison protocol

The [balanced sample](../eval2/benchmark/balanced_sample.jsonl) contains 10 ambiguous and 15 clear sample_supplies questions. Their IDs match the last 25 GPT-OSS records for each configuration. The earlier log also has six prior records per configuration. Each model runs C0a (no clarification), C0b (LLM clarification) and C2 (AtlasMind) with the original hidden intentions, schema snapshot and one-turn clarification limit.

The original evaluator checks generated pipelines against intended metrics and filter rules using a mock database. Its correctness score does not establish that the returned database rows match a reference result. The mock database can produce a query history warning. Benchmark records are written separately.

OpenRouter requests use temperature 0.1, top_p 1, low reasoning effort and a 4,096-token completion cap. The initial 2,048-token pilot used default reasoning. Muse Ember and GLM use JSON mode. Nemotron receives the evaluator's JSON instruction because its [catalog entry](https://openrouter.ai/api/v1/models) does not advertise response_format. These generation settings differ from the historical GPT-OSS run.

For comparable runs, record the benchmark revision, prompt, token budget and reasoning settings with each result. [GLM 5.3](https://openrouter.ai/models?variant=free) always uses reasoning and defaults to maximum effort. NVIDIA logs free endpoint requests, so exclude confidential and personal data.
