# Cleanup Phase 1 baseline

Branch `codex/cleanup-phase-1`, starting at commit `b9539ce6661563600331e52a0384e236fcc28980`.

## Working tree at entry

The existing `.gitignore` change adds `/tmp/`. The four local logs under `archive/publication/`, the `output/submission/ready-to-send/` ZIP and seven extracted files, and `cleanup.md` predate this phase. Preserve all of them. No repository source or evidence was deleted or edited during this phase.

## Inventory and dependencies

[File inventory and duplicate digests](cleanup-phase-1-inventory.md) covers all 843 tracked paths, the preview reproduction and local SQLite checkpoint inspection.

| Area | Contents and retention considerations |
| --- | --- |
| `server/` (75) | Express application, runtime configuration, lockfile and 34 Jest test files. |
| `eval2/` (534) | 14 benchmark files, 480 camera-ready files, 12 legacy result files, 10 runners, 13 scripts, schema snapshot, manifests and reproducibility documentation. Study result trees include executable code and fixtures. |
| `models/` (24) | Model runners, exploratory result records, comparison documentation and result-directory placeholders. |
| `archive/` (125) | 15 legacy LaTeX files, 109 publication artifacts and scripts, archive index. |
| `manuscript/` (4), `output/` (26), `evaluation_progress/` (7) | Canonical accepted manuscript, publication packages, verification and evaluation history. |
| `docs/` (40) | Setup, API, research and publication documentation, including artifact links. |

Server tests import evaluation runners (`aggregate`, `e2e_eval`, `run_targeted_reeval`, `run_benchmark_comparison`), camera-ready clarification, scoring, examples, verification and runner modules, the schema snapshot, benchmark CSV/JSONL and hidden intentions, accepted raw and fair comparison records, and `models/run.js`. The runtime quota limiter reads local `eval2/models.json` and persists usage in `eval2/state/`. These dependencies constrain future moves and CI path filtering.

## Server test baseline

- `npm ci` initially failed with `ENOTFOUND registry.npmjs.org` under restricted network access. The authorized retry `npm ci --no-audit --no-fund` installed all 471 packages. npm reported deprecated dependencies and a blocked optional package lifecycle script for `unrs-resolver`; Jest subsequently ran.
- `npm test` completed in 24.971 seconds. **33 suites passed, 1 failed; 301 tests passed, 1 failed, 2 skipped (304 total).**
- The existing `targetedRerun.test.js` dry-run test expects `gpt20bLive=true` and `qwenLive=true`. The runner only checks these through Groq's live model-list endpoint with a process-level API key. The test environment had no process-level key, and the first assertion failed with `false`. Its estimate assertions passed. Make the unit test independent of live provider availability during research tooling cleanup.
- The other suites passed, including query/voice route smoke tests, query execution, dashboard handling, safety and evaluation tests. The Git diff after testing showed only the pre-existing `.gitignore` modification among tracked files.

## Historical verification

- Node `v24.17.0`, npm `12.2.2`, Python `3.13.0`.
- The accepted ZIP SHA-256 is `98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992`. All 71 archive members match `SHA256SUMS`, and CRC validation passes.
- The documented command `python eval2/camera_ready/verification/verifyHistorical.py` initially failed at `eval2/benchmark/disagreements.csv` because the archived 85-byte CSV ends in CRLF and the checked-out 84-byte CSV ends in LF. Their normalized bytes agree. The three other differing baseline files are the wrapper's documented archived revisions.
- In a temporary checkout, supplying the exact archived CSV bytes after verifying line-ending equivalence allowed the unchanged historical verification routines to pass. Phase 25A verified 71 checkout originals, ten recorded SQLite hashes, 181 references, 12 batches and 750 unique fixture keys. Phase 32 independently reproduced the historical results. The runner integrity audit passed, including the two manifest hashes and 300 E2E traces. The normal wrapper still needs a line-ending compatibility correction in a later tooling change.
- All 22 LF-normalized source, input, amended configuration and pilot evidence fingerprints matched the current v2 freeze. All 14 local checkpoints passed SQLite `quick_check`; all ten scored checkpoints referenced by the historical study matched their recorded hashes. The scored outcome totals reconcile to 100 queries per 120b condition and 25 per 20b condition. The pilot checkpoints contain five outcomes each; the separate balanced 20b checkpoint contains no outcomes and one failed attempt.
- The original 120b C0a and three pilot checkpoints have the original quota limiter fingerprint; the current quota limiter uses the amended fingerprint. A search of available Git history did not locate the original matching limiter source. Several historical checkpoints also have a distinct model-config digest. Record this as a source recovery gap. The current checkpoints are evidence; resuming requires their original identity, settings and exact intended query IDs. No resume or provider call was attempted.

## Evidence retention rules

- Retain the accepted archive and manifest, its 71 source paths, all original raw generation records, annotations, benchmark splits, schemas, model comparisons, statistical summaries, freeze files, SQLite checkpoints and their study manifests. Preserve the distinction among 330 annotated queries, 318 scored gate queries, 100 E2E queries and the separate 25-query uniform comparison.
- Keep `manuscript/main.tex` as the accepted manuscript source. Preserve publication packages with their local classes, figures, sources, logs that substantiate claims and verification documents. Historical package copies can have independent provenance even when their bytes agree.
- Keep executable verifiers, replay tooling and fixtures embedded in results directories. Any future source fingerprint change requires preserving historical source access and a new protocol/checkpoint for new results. Never alter a stored identity to permit a resume.
- Keep generated results and local evidence until both provenance and dependencies are established. Ignore rules alone do not establish removability.

## Verified removal candidates for Phase 2

The inventory proves byte equivalence and a local Poppler reproduction for all 40 preview PNGs in `archive/publication/final830/{proofcheck,rebuild}/`. The PDF in each directory was rendered with `pdftoppm -png -scale-to 900` in a temporary directory, and all resulting page hashes matched. A repository text search found no caller of these specific PNGs. `proofpack.py` and `finalpack.py` use the respective directories for ZIP extraction, so retain the package contents and directory paths.

The following 25 redundant files are verified candidates, with 15 distinct `pack` renders retained to preserve the two visual check sets.

- `archive/publication/final830/proofcheck/test-01.png` through `test-10.png` (identical to the corresponding `proofcheck/pack` pages).
- `archive/publication/final830/rebuild/test-01.png` through `test-10.png` (identical to the corresponding `rebuild/pack` pages).
- `archive/publication/final830/rebuild/pack-03.png`, `pack-04.png`, `pack-06.png`, `pack-07.png` and `pack-09.png` (identical to the respective `proofcheck/pack` pages).

The 14 identical `svproc.cls` files, chart/configuration sources, manuscript copies, PDFs, figures, and `.gitkeep` placeholders remain retained pending package-specific and reference checks. The five other corresponding `pack` images across the two directories differ and retain their individual proof context.
