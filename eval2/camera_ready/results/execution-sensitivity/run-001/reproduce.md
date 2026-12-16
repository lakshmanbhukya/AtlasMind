# Reproduce run 001

Use Node 24.17.0, SQLite 3.53.0 through Node, MongoDB 8.0.8, server driver 6.21.0 and Python 3.13.0. Keep the original checkpoint files and byte encodings. From eval2/camera_ready/results/execution-sensitivity run the following read-only checks, stopping on errors. The 25A Python verifier also checks the accepted archive.

~~~powershell
node audit.cjs
node freeze.cjs
node replay.cjs
node decide.cjs
node metrics.cjs
node sensitivity.cjs
node packets.cjs
node ../../verification/semanticInvestigation.js
node diagnostics.cjs
node --test audit.test.cjs score.test.cjs diagnostics.test.cjs
python ../execution-correctness/verify.py
python verify.py
~~~

No provider, application database or candidate execution is needed for saved checks. The replay command verifies the completed checkpoint, keys and pipeline digests. The independent Python audit recalculates contrasts, uses the saved bootstrap limits for typesetting and checks the complete run file manifest. Archive files include the private reviewer key. Distribute only individual packets and the rubric to reviewers.

## Fresh replay in a separate copy

Keep the same paths and an empty run-001 containing only protocol.md, aliases.json, review/rubric.md and tables-preview.tex copied from this run. Use a new study directory or run ID for changed inputs or rules. Never overwrite a completed batch. Run node audit.cjs --write then node freeze.cjs --write. Review the intent counts and hashes. Run node replay.cjs --references --write before any candidate batch. Inspect all references, ties, invariant checks and six controls, recording a fresh fixtures/review.md. Run node replay.cjs --write to seed and validate C/D in a separate disposable authenticated local instance, then execute literal pipelines under read-only access with five seconds per call. Completed files are verified and skipped on resume. Preserve partial or failed files separately. MongoDB order may vary for unsorted results.

Append --write to decide.cjs, metrics.cjs, sensitivity.cjs, packets.cjs and diagnostics.cjs once in the listed order. Packet codes are random on creation and stable with the saved private key. Run python verify.py --write --tables, then in run-001 run tectonic tables-preview.tex and pdftoppm -scale-to 950 -singlefile -png tables-preview.pdf tables-preview. Inspect the standalone page. Return to the script directory, record verification and run python verify.py --write once to seal the file hashes. The ordinary commands above should then reproduce all saved data. Rebuilding the PDF can change its bytes.
