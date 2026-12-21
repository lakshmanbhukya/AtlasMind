# AMB-MQL accepted baseline archive

Phase 02 was completed on 2026-12-14. The archive holds 71 files from the working tree, with repository-relative paths and a SHA-256 manifest. [Archive](../../eval2/camera_ready/baseline/accepted-baseline.zip) · [File checksums](../../eval2/camera_ready/baseline/SHA256SUMS)

Archive SHA-256 `98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992`

## Contents and provenance

- The untracked `manuscript/main.tex` was captured byte for byte, including its inline tables and bibliography.
- The `eval2` snapshot includes annotation and benchmark inputs, schema snapshots, raw and derived results, LaTeX tables, runners, evaluation scripts, the frozen manifest and reproducibility notes. The 100-query run and the 25-query comparison retain their original files and paths.
- The `models` snapshot includes the exploratory run records and notes, including failed attempts and targeted reruns. The archive also includes the server package definition and lockfile. Local credentials and the ignored `eval2/state/` directory were excluded.
- The checkout was based on `3fe2a290094e611056679aa1260d62a9a003b1a8`. The archive captures the existing working copies of `clarificationSimulator.js`, `run_benchmark_comparison.js` and `run_fair_comparison.js`, which differed from that commit. The frozen evaluation manifest also records `gitCommit` `a083960` and `gitTag` `gate-frozen`. Phase 03 should reconcile which code and settings produced each reported result. [Frozen evaluation manifest](../../eval2/manifest.json)

## Verification

From the repository root, run `python eval2/camera_ready/verification/verifyHistorical.py` with Python 3, Node.js and the local SQLite files listed in the [execution inventory](../../eval2/camera_ready/results/execution-correctness/inventory.json).

The [verification script](../../eval2/camera_ready/verification/verifyHistorical.py) creates a temporary checkout for the historical checks. Phase 25A uses the archived manuscript, reproduction guide, server package metadata and lockfile, and six evaluation scripts revised during cleanup. The script's `REVISED` set lists these ten files. It verifies that the current `disagreements.csv` matches the archive after line-ending normalization and uses the archived bytes in the temporary checkout. The other 60 files come from the current checkout and are checked against the frozen manifest. Phase 32 uses the [illustrated draft](../../archive/publication/illustrated-original.tex). The runner audit checks the current code with temporary LF copies of the two manifest inputs. The original archive and working files stay unchanged.

### Original Phase 02 check

Reopened the ZIP, checked its entry list and CRCs, and matched the SHA-256 of every archived entry against both the manifest and its working-tree original. The scope was the available repository evidence. The conference portal copy of the submitted paper was unavailable for byte comparison.
