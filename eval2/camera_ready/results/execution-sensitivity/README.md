# Phase 25B · Execution sensitivity

On A/B the frozen 120B comparison remains 14/81 for C2 versus 17/81 for C0b, a difference of −3.7 percentage points (95% paired bootstrap interval −12.3 to +3.7, exact McNemar p = 0.5488). This post hoc project starts with reproduction only.

From this directory run the following with Node 24.17.0, the installed server dependencies, mongod 8.0.8 on PATH and the original local SQLite checkpoints.

~~~powershell
node audit.cjs
node --test audit.test.cjs
~~~

The first command checks the [25A manifest](../execution-correctness/run-001/manifest.json), opens the ten databases read-only and uses saved responses as the only executor for the simulator. The [inventory](run-001/inventory.json) records SHA-256 over file bytes and JSON.stringify for structured values. The question and reference files cover wording and approved intent. The reference ledger includes full rankings. Each record includes a final pipeline digest or null, a clarification trace digest and a reconstructed follow-up digest or null. The 62 follow-ups include bypass requests. The checkpoints retain traces rather than literal request bodies, so matching the traces cannot independently verify the original wire text.

The audit joins by model, condition, ID and fixture, checks source and pipeline hashes, runs the frozen comparator on raw rows and independently aggregates its decisions. The [audit](run-001/strict-audit.json) compares nine count vectors with the question table and reconciles the primary pairs. The overlapping matched 120B subset is never added to the full cohort. For intervals and archive validation use the [25A checks](../execution-correctness/run-001/verification.md).

Creation used node audit.cjs --write once in an empty run-001 directory. Existing outputs are compared byte for byte. Preserve failures and allocate a new directory and run ID before changing frozen inputs or rules. The parser-attempt directory preserves a failed development check. Later tables reused cohort names and overwrote expected values in that parser. The corrected version isolates the question section and rejects repeated rows. Source and decision differences were empty in both attempts.

## Completed study

The initial audit used only archived rows. The [frozen protocol](run-001/protocol.md) then governed four views and two new local synthetic fixtures. C2 and C0b agreed on 31/81 and 22/81 respectively under prefix scoring on A/B. Mapping alone added no successes. See the [report](../../../../docs/research/execution-sensitivity.md), [standalone tables](run-001/tables-preview.pdf), [diagnostics](run-001/diagnostics.md), [verification](run-001/verification.md) and [complete commands](run-001/reproduce.md).

The [rubric](run-001/review/rubric.md) and 243 individual packets are ready. Keep the private key and results away from reviewers. Two independent labels per packet and subsequent adjudication are pending. No model inference or participant contact took place.
