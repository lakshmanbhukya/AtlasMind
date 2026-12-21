# Cleanup Phase 2 repository and tooling

Changes continue from the [Phase 1 baseline](cleanup-phase-1.md) on `codex/cleanup-phase-1`.

## Repository cleanup

- Removed 25 SHA-256-matched, reproducible preview PNGs (3,188,634 bytes). These are precisely the candidates listed in the [Phase 1 removal inventory](cleanup-phase-1.md#verified-removal-candidates-for-phase-2). Rechecked every candidate against its retained counterpart and the accepted archive manifest before removing it.
- Retained 15 distinct page renders and both source PDF packages. The [original comparison inventory](cleanup-phase-1-inventory.md#exact-duplicate-groups) records the removed files' digests and paths. The source PDFs can reproduce all 40 original renders with `pdftoppm -png -scale-to 900`.
- Consolidated `server/.gitignore` into the repository `.gitignore`, preserving its nested server exclusions and the existing `/tmp/` rule. Added scoped rules for Jest coverage, regenerable publication previews and LaTeX build products. Git ignore checks confirmed server credentials, generated files and local SQLite checkpoints are ignored. Accepted JSONL, manifests, manuscript sources, the script-required `archive/publication/main.log` and the two Jest publication logs remain available to Git. The existing `recheck830` LaTeX log is now ignored and remains on disk. The ready-to-send package and all its extracted files remain on disk.
- All 14 identical `svproc.cls` files have a corresponding `svproc` manuscript next to them. The two bar builds each require their local `charts.tex` and `configuration.tex`; canonical sources are also used by packaging scripts. The compact manuscript is read by `short.py`, and matching manuscript/figure/PDF copies retain their standalone package purpose. All were retained.
- Opened the eight tracked ZIPs and the local ready-to-send ZIP and checked every member for CRC corruption. Every ordinary publication ZIP contains its source, PDF, class and existing figures where bundled. The nested ZIP inside `output/submission/final.zip` also passed its CRC check. No publication packages were edited.

## Runtime, dependencies and CI

- The application package and lockfile declare Node.js `24.x`, CI uses Node 24, and the Docker build and runtime stages use `node:24-alpine`. The lockfile change affects only the root engine metadata. All dependency versions and integrity hashes remain identical.
- The Docker build uses `npm ci --omit=dev` and copies application sources and package metadata. An explicit `.dockerignore` allows only these inputs and excludes test files, host dependencies and local credentials from the Docker context.
- Reviewed all nine direct runtime dependencies and three development dependencies. Each has a runtime, research runner, test or npm-script caller. Retained all of them. npm reported dependency deprecations during installation; the Docker production install's audit reported nine findings (two moderate, five high and two critical). Dependency migrations and audit remediation remain separate from this cleanup.
- CI runs the server suite for changes under `server/`, `eval2/`, `models/` and the CI workflow itself. Pull requests also validate the Docker image without publishing it. The release job continues to require server changes on a push to `main` so research-only changes do not publish a new image.
- Updated [setup documentation](SETUP.md) with the runtime and Docker build command. YAML parsing and Git ignore checks passed.

## Test and research verification

| Check | Result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Passed on Node v24.17.0; 471 packages installed. |
| Production-only locked install | Passed in a temporary directory; 141 packages installed, all nine direct runtime modules loaded on v24.17.0. |
| `npm test` | **34/34 suites passed; 302 tests passed, 2 skipped**, zero failures. Jest reported a worker teardown warning. |
| `docker build -t atlasmind-server:phase2 server` | Passed after Docker Desktop recovered from its initial startup timeout; built the Node.js 24 Alpine production image. |
| Offline container smoke check | Passed on Node v24.24.0. All nine direct production dependencies loaded, the server entry point exists, and the local `.env`, uploads, tests and direct development dependencies are absent. |
| `python eval2/camera_ready/verification/verifyHistorical.py` | Passed, including 71 accepted archive entries, ten scored SQLite hashes, 181 references, 12 batches, 750 fixture keys, Phase 32 and the legacy runner integrity audit. |
| Frozen input/source fingerprints | 21 of 22 unchanged; only the root-engine metadata in `server/package-lock.json` changed. |
| `git diff --check` | Passed. |

The Phase 1 dry-run test assumed live Groq model-list responses. Its unit test now supplies a controlled credential and mocked HTTPS responses, checks both GET requests target the model-list endpoint and verifies the same estimates and availability flags. This test runs without a provider account or network access. The production research runner is unchanged.

## Reproduction and carry-forward

The direct historical verifier now uses the archived pre-cleanup package and lockfile in its temporary checkout, and checks `disagreements.csv` for content equality before restoring only its archived newline encoding. The current benchmark, accepted archive and recorded results stay unchanged. The [accepted baseline guide](research/accepted-baseline.md) documents this behavior.

The original lockfile is retrievable from the accepted ZIP and commit `b9539ce6661563600331e52a0384e236fcc28980`; both match the frozen LF SHA-256 `5ae0c6016ac80a16957f047f11975106c597523750098d19aa73247f53bd8a0b`. The current normalized lockfile SHA-256 is `8befa5c878a65b552587e54cfcfb212104e147d19fcf1e295359589f4aa08640`. Historical checkpoint identities stay unchanged. Use a historical checkout with the matching configuration and source for reproduction, and separate protocol identities for future modified runs. The original quota limiter source recovery gap recorded in Phase 1 remains open.
