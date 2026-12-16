# Phase 25A results

[Execution correctness study](../../../../docs/research/execution-correctness.md)

Step 1 completed. See the [feasibility report](feasibility.md) and [input inventory](inventory.json). Create one subdirectory per frozen run, beginning with `run-001/`. Keep earlier runs and failed attempts intact.

| Planned path within a run | Contents |
|---|---|
| `manifest.json` | Frozen input paths and hashes, fixture versions, eligible IDs, software and comparison rules |
| `references.jsonl` | Expected results or local artifact references, cardinality, ordering and exclusions |
| `batches/` | Immutable per-batch outcomes and attempt logs, including failures |
| `checkpoint.json` | Verified batches, hashes, counts, missing keys and resume command |
| `summary.json` | Per-query aggregates, denominators, paired estimates and uncertainty |
| `errors.md`, `tables.tex`, `reproduce.md` | Error analysis, publication tables, commands and verification evidence |

Use model, condition, query ID and fixture ID as the outcome key within a run. Track attempts separately. Write and verify a batch before advancing its checkpoint. On resume, reconcile the checkpoint with saved records and input hashes. Count each question once per condition after applying the frozen fixture rule.

Keep credentials and private data out of artifacts. Link to approved local fixtures when raw outputs cannot be shared. Append a run entry below when a run begins.

## Run index

[run-001](run-001/reproduce.md) completed steps 2–5. [Frozen rules](protocol.md) · [Manifest](run-001/manifest.json) · [References](run-001/references.jsonl) · [Replay checkpoint](run-001/checkpoint.json) · [Comparisons](run-001/comparisons.jsonl) · [Tests](run-001/tests.txt) · [Exceptions and manual review](run-001/errors.md). [Steps 6–7 analysis](run-001/analysis.md) verified 375 query outcomes and 12 paired contrasts. [Step 8 review](run-001/disagreement-review.md) covers all 375 outcomes. Steps 9–10 completed. [Research report](../../../../docs/research/execution-correctness.md) · [Summary](run-001/summary.json) · [Tables](run-001/tables-preview.pdf) · [Verification](run-001/verification.md).
