# Groq access and scored-run budget

On 14 December 2026, the local evaluation credential authenticated to the official Groq model catalog. It returned `openai/gpt-oss-120b` and `openai/gpt-oss-20b` as active. The read-only request made no inference calls. The key's masked suffix matched a key in the console's Default Project. Billing showed the Free plan, and the project inherited the organization limits with no overrides. Both project keys showed zero API calls over the preceding 24 hours at inspection. This usage view is a point-in-time check. Refresh it at batch start since other usage can reduce available quota. [Model catalog documentation](https://console.groq.com/docs/models) · [Organization limits](https://console.groq.com/settings/limits) · [Project limits](https://console.groq.com/settings/project/limits) · [Project keys](https://console.groq.com/keys)

| Tier | Requests/minute | Tokens/minute | Requests/day | Tokens/day |
| --- | ---: | ---: | ---: | ---: |
| Verified Free project, each model | 10 | 8,000 | 100 | 200,000 |
| Public Developer reference, each model | 1,000 | 250,000 | Check account | Check account |

Use the lower effective project and organization limits, including any separate input and output limits. Leave headroom for other usage on the organization. Public defaults are planning figures. [Groq rate limits](https://console.groq.com/docs/rate-limits) · [Developer model limits and pricing](https://console.groq.com/docs/models)

Budget the study against a single authorized organization quota. Teammate keys in the same organization share the limit. Groq's policy prohibits coordinating multiple accounts or organizations to exceed usage limits. Additional research capacity requires Groq approval or an authorized plan with higher limits. [Groq acceptable use policy](https://console.groq.com/docs/legal/ai-policy)

## Phase 14 planning estimates

Each record can use one generation in C0a and up to two in C0b or C2. A local gate card can replace the first C2 provider call. Some clarification paths end without a reply. The planning ceiling uses five generation calls per question across the three conditions. It adds one JSON-mode probe per fresh five-record batch process and a rounded-up 15% reserve on generations for retries. Process restarts and repeated failed probes can exceed that reserve. [Protocol](../../eval2/camera_ready/clarificationProtocol.js) · [Runner checkpoint and retry behavior](resumable-runner.md)

| Workload | Records | Generation calls before retries | Fresh processes | Retry reserve | Planned transport attempts |
| --- | ---: | ---: | ---: | ---: | ---: |
| 120B pilot | 15 | 25 | 3 | 4 | 32 |
| 120B scored | 300 | 500 | 60 | 75 | 635 |
| 20B scored | 75 | 125 | 15 | 19 | 159 |

An offline capture of the 100-query prompts across C0a, C0b and C2 used the real protocol and a mocked Groq transport. Across 459 generation requests, the largest input estimate was 2,202 tokens using the limiter's `ceil(characters / 3.5)` heuristic. Archived 120B usage had a 2,000-token maximum prompt and a 411-token maximum completion across 300 records under historical settings. The Phase 14 planning case used 2,500 input and 500 output tokens per attempt. Its stress case uses 2,500 input and the 2,048-token completion cap. Both charge each attempted call at full size and assume uncached input. [Token estimator](../../server/src/services/quotaLimiter.js) · [Archived usage](../../eval2/results/e2e_raw.jsonl) · [Groq request settings](../../server/src/services/groqService.js)

| Model | Attempts | Planning total tokens | Stress total tokens | Planning cost | Stress cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| 120B including pilot | 667 | 2,001,000 | 3,033,516 | $0.79 | $1.52 |
| 20B | 159 | 477,000 | 723,132 | $0.10 | $0.18 |

The current schedule uses the Free tier with a $0 spend bound. Paid estimates use $0.33 input and $0.71 output per million tokens for 120B, and $0.17 input and $0.36 output for 20B. If paid usage is authorized later, the proposed stop points are $0.10 for the pilot, $1.75 for 120B including the pilot, and $0.25 for 20B. The combined $2.00 is a proposed experiment budget. These are operator stop points, since the runner does not enforce dollars and Groq's paid monthly spend limit is organization-wide. [120B pricing](https://console.groq.com/docs/model/openai/gpt-oss-120b) · [20B pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [Groq spend limits](https://console.groq.com/docs/spend-limits)

## Scored-run schedule

The 120B pilot reported **46,084 tokens across 17 generations**: 35,956 prompt and 10,128 completion tokens. That is 2,711 tokens per generation on average. The largest observed total was 3,052 tokens, with separate maxima of 2,316 prompt and 1,132 completion tokens. The five development queries give a token-size estimate. The schedule takes its call volume from the 459-generation offline replay over the actual 100 scored inputs and keeps the five-call-per-question volume as a stress case. Probe usage, SDK retries and failed attempts are outside the measured generation totals. [Live audit](../../eval2/camera_ready/results/pilot-120b-audit.json) · [Pilot review](pilot.md)

| Scored workload | Generation + probe + retry allowance | Token allowance per attempt | Total tokens | Minimum Free quota days |
| --- | ---: | ---: | ---: | ---: |
| 120B planning | 459 + 60 + 69 = 588 | 3,100, rounded above the pilot peak | 1,822,800 | 10 |
| 120B stress | 500 + 60 + 75 = 635 | 4,548 | 2,887,980 | 15 |
| 20B provisional stress | 125 + 15 + 19 = 159 | 4,548 | 723,132 | 4 |

The operator authorized using the full 200,000-token Free allowance when needed. Quota-day counts use at most 90 requests and 200,000 tokens per model per provider window, based on the Phase 14 Free limits. That fits 64 allowances per day at 3,100 tokens or 43 at 4,548, before shared usage and batch boundaries. Use provider usage to reconcile the whole window. The table budgets probes and retries at a full generation allowance. The 20B row stays on the stress estimate until comparable 20B usage is available. The scored schedule excludes the completed pilot. Any pilot usage still in the current quota window reduces the remaining capacity.

1. Run 120B C0a, C0b and C2 in that order, one process at a time with separate condition checkpoints. Use the [frozen generation and scoring settings](pilot.md#scored-protocol-frozen-on-15-december-2026) and the [current pacing amendment](../../eval2/camera_ready/groq-pacing-amendment-v2.json). The scored continuation uses longer slices in one process so the request bucket and cached provider probe persist. Checkpoints save each result individually. Phase 13 review packets retain their five-question grouping.
2. The two Groq models use a local cap of 10 requests per minute and a rolling reservation stop at 200,000 tokens. The local token-per-minute throttle has been removed. Groq still enforces the active project's provider limits. Check remaining allowance and the provider reset before a new window. Resume when both the local window and provider quota permit it. [Limiter](../../server/src/services/quotaLimiter.js) · [Checkpoint behavior](resumable-runner.md)
3. With a first full quota window on 15 December, the original 10-window estimate put the earliest planning finish around **24 December**, beyond the **21 December** camera-ready deadline. The 120B run finished under the operator-authorized continuation amendments recorded in the roadmap. Phase 19 uses the second pacing amendment and retains the 20B local reservation stop. Keep the accepted evidence as the camera-ready basis if the extension is incomplete, and report any partial run with its actual matched denominators. [Publication deadline](publication-requirements.md) · [20B runbook](phase19-model-comparison.md)
4. If a paid tier is separately authorized, recalculate against its verified limits and update the pacing configuration before opening any scored checkpoint that will use it. At the earlier provisional five-attempts-per-minute allowance, 588 attempts imply about 118 minutes of 120B call slots before backoff, review and checkpoint overhead. Any pacing change produces a different model-configuration fingerprint and requires a separately identified run configuration. The Free schedule carries a $0 spend bound.

### 195,000-token notice

The limiter emits a notice once per model and local rolling window when reported generation usage reaches or passes 195,000 tokens. The number is tracked usage from returned generation responses, which can differ from the provider total when probes, retries or other traffic consume quota. The separate 200,000-token reservation stop remains in force. A provider limit or a reservation that would cross the stop can end the run before the notice. [Limiter](../../server/src/services/quotaLimiter.js)
