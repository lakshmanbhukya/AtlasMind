# Phase 25 · Reproducibility settings

The [compact LaTeX table](../../eval2/camera_ready/results/analysis/configuration.tex) covers the accepted studies and matched GPT-OSS extensions. For Phase 26, include it from the manuscript directory with `\input{../eval2/camera_ready/results/analysis/configuration.tex}`. It uses standard LaTeX. NR means the run evidence does not establish a value. Current application defaults cannot recover historical requests.

## Cohorts and scoring

Each generation study uses C0a (direct generation, no clarification), C0b (model may ask, no gate) and C2 (gate plus model). Count each ID once per condition. All replies in these comparisons were simulated. No human satisfaction data exist.

| Study and evidence | Distinct inputs per condition | Clarification, verification and outcomes |
|---|---|---|
| Accepted gate · [labels](../../eval2/benchmark/test_split.jsonl) · [replay](framework-verification.md) | 110 each from `sample_supplies`, `sample_analytics`, `sample_mflix`. Exclude 12 out of scope. Score 69 ambiguous and 249 clear. | Offline baseline vs extended gate. The extended replay matched all 330 decisions at inclusive distance 3 tokens with collocation guards. Baseline executable settings NR. Report recall, precision and unnecessary prompts. |
| Accepted 120B · [traces](../../eval2/results/e2e_raw.jsonl) · [runner](../../eval2/runners/e2e_eval.js) | 100 (81 supplies, 18 analytics, 1 movie). Use annotator labels 38/62, independent of the original 55/45 design split. | C0b records no replies. C2 used the baseline gate without the verifier. Gate responses used offered choices or bypass. The trace counts bypass as two interactions. No shared reply cap is documented. Score silence among ambiguous queries and interruptions among clear queries. |
| Uniform 120B · [records](../../eval2/results/fair_comparison_records.jsonl) · [runner](../../eval2/runners/run_fair_comparison.js) | Last 25 per condition from 93 rows, 10 ambiguous and 15 clear supplies questions. | One reply for C0b/C2 using hidden intent, Other or bypass. C2 uses the extended gate. Exact historical threshold override NR. The scorer checks ambiguous pipelines for compliance across all arms. Only 5/15 clear questions have specific checks. The rest accept a nonempty pipeline. Unresolved cases fail. |
| Extension 120B · [reconciled cohort](../../eval2/camera_ready/benchmark/queries.jsonl) | Same 100 IDs and 38/62 labels. 300 outcomes. | [Frozen protocol](pilot.md) below. Reference shapes eligible for 81/100. |
| Extension 20B · [matched audit](phase19-model-comparison.md) | Same 25 supplies IDs and 10/15 labels. 75 outcomes. | Same protocol. Reference shapes eligible for 25/25. Compare only matched IDs with 120B. |

The [historical audit](artifact-audit.md) details exclusions and inconsistencies. Both accepted generation studies used Groq `openai/gpt-oss-120b`. Their runners specify temperature 0.1. Per-request decoding, top-p, output cap, seed, reasoning effort, exact prompt and few-shot selections, Node.js, SDK and database versions are NR. The manuscript describes five documents per collection. The [archived schema](../../eval2/schemas/schemas_snapshot.json) lacks the original document export. The exact draw is NR.

## Frozen extension

The [freeze](../../eval2/camera_ready/protocol-freeze-v1.json) pins Groq `openai/gpt-oss-120b` and `openai/gpt-oss-20b`, Node.js 24.17.0, Groq SDK 0.12.0, temperature 0.1, top-p 1, 2,048 output tokens and 240 seconds per record. Seed and reasoning effort were omitted. The matched comparison recorded raw JSON prompting. Served revisions and live MongoDB version are NR. The [pilot](../../eval2/camera_ready/results/pilot-120b-audit.json) used five separate development prompts with 120B in all three conditions for validation only.

- Prompt date 14 December 2026. The [selector](../../eval2/camera_ready/examples/select.js) chooses up to three examples by dataset and collection from [bank v1](../../eval2/camera_ready/examples/v1.json) in every condition. Memory writes are disabled.
- [C0b and C2](../../eval2/camera_ready/clarificationProtocol.js) share one simulated reply maximum. Only C2 enables the extended gate at distance 3 and the verifier after a structured reply yields a pipeline. Unchecked cases are distinct from passes.
- [Scoring](../../eval2/camera_ready/score.js) separates validation and reference shape from execution. [Analysis](../../eval2/camera_ready/results/analysis/summary.json) retains unresolved cases and reports silence, unnecessary prompts, turns and costs. Execution equivalence is unscored throughout.
- The 19 LF-normalized SHA-256 fingerprints match the freeze after applying the quota limiter change in [pacing v1](../../eval2/camera_ready/groq-pacing-amendment-v1.json) and [v2](../../eval2/camera_ready/groq-pacing-amendment-v2.json). Separate local budget amendments cover [C0b](../../eval2/camera_ready/phase17-provider-quota-amendment.json), [C2](../../eval2/camera_ready/phase18-provider-quota-amendment.json) and [20B completion](../../eval2/camera_ready/phase19-provider-quota-amendment.json). The analysis lists all ten checkpoint hashes.

## Exploratory runs

The [model audit](multi-model-audit.md) separates the following runs from the frozen comparison. Each complete run covers the same 25 supplies IDs across three conditions, giving 75 records. The legacy one-reply protocol and pipeline checks apply. Exact historical gate threshold, prompt examples, served revisions and runtime versions are NR unless listed.

| Model and provider | Generation and replay details |
|---|---|
| Muse Ember 1.1 Free via OpenRouter | Temperature 0.1, top-p 1, cap 4,096, low reasoning, JSON object mode. |
| Nemotron 3 Ultra 550B A55B via NVIDIA NIM | Temperature 0.1, top-p 1, cap 4,096, medium reasoning, raw JSON. The separate targeted rerun retained 63 rows and restarted 12 questions with revised simulator answers. |
| GPT Sol 6.2 chat replay | Owner-reported identity. Shared chat context and reused answers. Provider settings, decoding and generation timing NR. |
| Gemini 4 Hydrogen Medium via Antigravity | CLI 1.5.31, isolated conversations, combined prompt. CLI-controlled decoding values NR. GLM yielded no scored records. |

## Offline checks

Model, decoding, few-shot examples and reply budgets do not apply. Runtime versions are NR except where indicated.

| Evidence | Settings and measure |
|---|---|
| [Proximity](proximity-sensitivity.md) and [sampling](../../eval2/camera_ready/results/schema-sampling/README.md) | Same 318 scored questions. Sweep distances 1–5 on the snapshot. Separately fix distance 3 and sample 3, 5, 10 or 20 of 150 shapes per collection for seeds 1–20. Report gate errors and field coverage. |
| [Contextual rules](semantic-investigation.md) | Supplies development, 213 held-out analytics and movie queries (44/169). Compare distance 3 with and without contextual rules. Node.js 24.17.0 for timing. |
| [Verifier pilot](../../eval2/camera_ready/results/verifier-ablation/README.md) | Nine controlled pipelines (four aligned, five misaligned). Compare full checks with metric, direction or alias checks disabled individually. Count false acceptances and rejections. Node.js 24.17.0. Independent labels pending. |
| [Independent questions](artifact-audit.md) | Separate 25 cases (five trigger-free, five missing metrics, 15 clear). Count gate prompts and availability of Other. No selections simulated. |
| [Safety](security-evaluation.md) | 247 pipelines, 12 collection names and five separate approval checks. Report decisions separately from the new Node.js 24.17.0 regression suites. |
