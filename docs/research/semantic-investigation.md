# Phase 22 — Contextual ambiguity detection

The extended deterministic gate reproduced all 330 archived decisions. Under the Table I scoring rule, 12 temporal cases are excluded and 69 of 318 questions count as ambiguous. All 31 misses returned `no_vague_term`. The gate found 38/38 lexical cases, 0/26 paraphrases and 0/5 questions with unspecified aggregation intervals. These figures describe gate decisions before any model fallback. [Archived comparison](artifact-audit.md) · [Per-question decisions and categories](../../eval2/camera_ready/results/semantic/summary.json)

## What the missed questions leave open

| Missing information | Cases | Example and possible clarification |
| --- | ---: | --- |
| Relative prominence | 11 | “Show the leading items.” Should items be ranked by units sold or revenue? |
| Performance or impact | 12 | “Which assets made the greatest impact?” Should impact mean traded value or transaction count? |
| Audience or critic preference | 3 | “Find the films with the strongest overall reception.” Which rating source should determine the ranking? |
| Age bands | 2 | “Count transactions for each customer age group.” What age boundaries should define each group? |
| Time intervals | 2 | “Count movies by type and release period.” Should periods be years or decades? |
| Runtime bands | 1 | “Show the number of movies in each runtime range.” Which runtime boundaries should be used? |

These are post-hoc descriptions and illustrative questions. The first three groups need a ranking criterion. The remaining groups need bucket boundaries even when the count itself is clear. The [analysis script](../../eval2/camera_ready/verification/semanticInvestigation.js) assigns one description to each missed ID after detection.

## Exploratory held-out comparison

I developed the [contextual rules](../../eval2/camera_ready/verification/contextualGate.js) using the supplies examples and froze them before reviewing the analytics and movie questions for this study. The 105 scored supplies questions are excluded from the comparison. The remaining 213 questions were held out from rule development. Earlier studies used the same benchmark, and wording patterns recur across databases, such as “Show the leading items” and “Show the leading assets.” The comparison measures transfer across these databases and includes familiar phrasing.

The prototype retains every request from the default extended gate at proximity threshold 3. When the gate reports no vague term, the prototype checks for a selection request with a prominence phrase and no explicit numeric field binding, or a grouping request with an unspecified age or time interval. The detector receives only the text, scoped schema and gate diagnostics. This is a rule-based detection experiment. It does not evaluate embedding similarity, clarification cards, simulated replies or downstream pipeline correctness.

| Held-out endpoint | Extended gate | With contextual rules |
| --- | ---: | ---: |
| Overall recall | 23/44 (52.3%) | 36/44 (81.8%) |
| Lexical recall | 23/23 | 23/23 |
| Paraphrase recall | 0/19 | 13/19 (68.4%) |
| Aggregation-grain recall | 0/2 | 0/2 |
| Unnecessary questions | 22/169 (13.0%) | 23/169 (13.6%) |
| Analytics recall | 14/22 | 19/22 |
| Analytics false positives | 11/84 | 11/84 |
| Movie recall | 9/22 | 17/22 |
| Movie false positives | 11/85 | 12/85 |

All 14 changed decisions were new requests. Thirteen recovered paraphrases and one interrupted the clear-labeled request “Show me the strongest films” (`mflix-0322`). Six paraphrases remained undetected, including “Which assets made the greatest impact?” The two held-out grouping requests used “release period” and “runtime range,” outside the frozen interval patterns. Both came from the movie database. A follow-up evaluation needs independently written questions covering additional interval types and clear requests with similar language. [Scored IDs and changes](../../eval2/camera_ready/results/semantic/summary.json)

## Timing and reproduction

The median batch mean was 96.7 microseconds per question for the gate and 114.6 with contextual rules. The median within-pair increase was 15.3 microseconds. Each batch ran all 213 held-out questions against preloaded scoped schemas. After 20 warm-up pairs, the script timed 101 pairs with alternating order using the monotonic Node clock. These local CPU timings exclude disk reads and model calls. A second run reproduced every decision and measured a 13.4-microsecond median paired increase. [Recorded batch timings](../../eval2/camera_ready/results/semantic/latency.json)

Run the following from the repository root with Node.js 24 to verify the saved summary and repeat timing. Add `--write` to regenerate both files with fresh timings.

```powershell
node eval2/camera_ready/verification/semanticInvestigation.js
```
