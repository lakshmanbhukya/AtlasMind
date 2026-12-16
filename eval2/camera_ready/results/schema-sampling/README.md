# Phase 12 schema sampling sensitivity

The historical checkout and accepted baseline archive hold the static schema profile used by the gate evaluation. The original document export remains unavailable. On 15 December 2026 IST, a read-only capture from the owner's current MongoDB sample collections supplied a fixed pool for a separate extension. The capture used the eight collections in the table below. [Historical schema](../../../schemas/schemas_snapshot.json) · [Frozen document shapes](document-shapes-v1.json)

| Database | Scoped benchmark collections | Current pool per collection |
| --- | --- | ---: |
| `sample_supplies` | `sales` | 150 |
| `sample_analytics` | `accounts`, `customers`, `transactions` | 150 |
| `sample_mflix` | `comments`, `movies`, `theaters`, `users` | 150 |

## Method

MongoDB's sampling operator captured 150 distinct documents per collection once. The preserved pool contains 1,200 value-redacted document shapes. Before saving, the capture checked that each redacted shape preserved the field names, types and numeric-sample flags used by the gate. The customer `tier_and_details` dictionary uses anonymous keys in the saved shapes. Coverage counts each repeated dictionary-key pattern as a single path. Coverage is the share of collection-specific field paths found in the full frozen pool.

The runner replayed seeds 1–20. For each collection and seed, the four sample sizes used nested prefixes of the same seeded draw without replacement. The gate used proximity threshold 3 and the original scopes. Each setting replayed all 330 queries and scored the 318 in scope (69 ambiguous, 249 clear), using the same rules as the proximity sweep. Profiling and gate times measure local replay over the frozen shapes. The timing excludes MongoDB access. [Runner](../../verification/schemaSampling.js) · [Proximity methods](../../../../docs/research/proximity-sensitivity.md)

## Results

| Documents per collection | Mean field coverage (seed range) | Mean precision | Recall | Mean F1 | Mean unnecessary clarifications |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 | 94.71% (83.50–99.03%) | 51.65% | 55.07% | 53.30% | 14.30% |
| 5 (profiler default) | 97.23% (91.26–99.03%) | 51.92% | 55.07% | 53.45% | 14.14% |
| 10 | 98.79% (97.09–99.03%) | 52.05% | 55.07% | 53.52% | 14.06% |
| 20 | 99.08% (99.03–100.00%) | 52.05% | 55.07% | 53.52% | 14.06% |

All 80 seed-and-size settings detected 38 of 69 ambiguous queries. At 10 and 20 documents, all seeds produced 35 unnecessary clarifications among 249 clear queries. The local mean profiler time rose from 0.52 ms at three documents to 1.66 ms at 20 across the eight collections. Mean replay time per gate decision ranged from 0.111 to 0.120 ms across sample sizes. These results describe this captured pool and benchmark. [Full seed-level results and fingerprints](summary-v1.json)

Replay the frozen pool offline from the repository root with `node eval2/camera_ready/verification/schemaSampling.js`. The profiler and gate metrics are reproducible from the snapshot. Timing will vary with the machine and process load.
