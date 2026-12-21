# Cleanup Phase 5 verification and handoff

Final checks used Node.js 24.17.0 on Windows, the locked server dependencies and the existing local SQLite checkpoints.

## Verification

| Check | Result |
| --- | --- |
| `npm run test:coverage` | 34 suites passed, 302 tests passed, 2 skipped, zero failures |
| Coverage | 73.18% statements, 67.46% branches, 77.94% functions, 74.52% lines |
| Execution correctness and sensitivity `node --test` | 24 tests passed, including the disposable local MongoDB fixture test |
| `python eval2/camera_ready/verification/verifyHistorical.py` | Passed; 71 archive members, 10 SQLite hashes, 181 references, 12 batches, 750 fixture keys, Phase 32 counts, runner integrity and 300 E2E traces |
| `python eval2/camera_ready/results/execution-sensitivity/verify.py` | Passed; 6,000 fixture decisions, 4,500 question rows, 243 review packets, 108 groups and 108 contrasts |
| Submission packages | All six ZIPs under `output/submission/` passed CRC and completeness checks, including the local ready-to-send ZIP and the nested final ZIP |
| Changed Markdown links and cumulative `git diff --check` | Passed |

The server suite verifies cookie authentication and connection ownership in the connections tests, query and voice adapter response mapping and transcription metadata in the route smoke tests, approval-token ownership, expiration and replay in the approval tests, and scoped collection, cross-database and nested aggregation rejection in the scope and safety tests. The query execution tests exercise the shared engine. Route source files and [API contracts](API.md) match the pre-cleanup baseline.

## Evidence and cumulative review

- The accepted manuscript, original result directories, exploratory model files and tracked submission packages have no changes relative to `b9539ce6661563600331e52a0384e236fcc28980`.
- The 25 deleted PNGs correspond to the [verified duplicate inventory](cleanup-phase-1.md#verified-removal-candidates-for-phase-2). The remaining deletion consolidates `server/.gitignore` into the repository ignore file.
- The historical verifiers passed with all local SQLite prerequisites available. No new model generations were performed. New runs have their own versioned protocol and fingerprint.
- The original four publication logs and ready-to-send package remain local; the pre-existing `/tmp/` ignore rule is retained. Coverage output is ignored.
- Phase 2 verified the locked installation and Docker image. Its existing dependency audit findings remain documented in the [tooling report](cleanup-phase-2.md). The [historical source recovery gap](cleanup-phase-1.md#historical-verification) remains open for resuming original checkpoints.

## Review history

The four preceding phases are grouped into commits for the baseline inventory, repository and tooling cleanup, server architecture, and research tooling. The cleanup branch starts from the camera-ready branch at `b9539ce`, which is the intended draft PR base. The existing GitHub Actions workflow automatically runs for pull requests targeting `main`; local test results above cover this intermediate review branch.

The cleanup branch is prepared for a user-authorized push to the configured GitHub origin and draft PR against `codex/camera-ready-phase-26`.
