# AtlasMind codebase cleanup plan

Create a prioritized, evidence-based cleanup plan that makes AtlasMind easier to understand, maintain, and develop while preserving accepted research and publication evidence.

## In scope
- Full codebase cleanup, covering server code, tests, dependencies, tooling, documentation, research runners, and repository organization.
- Identify cleanup candidates, dependencies, and verification steps.
- Preserve essential research and publication evidence, accepted manuscript, original run artifacts, and existing working changes. Remove historical files only after verifying redundancy, provenance and references.

## Initial findings

The repository has about 843 tracked files, including 534 under `eval2/`, 125 under `archive/`, and 75 under `server/`. There are local changes and untracked publication outputs. Cleanup scope matters because the bulk of the repository is research evidence.

## Implementation plan

### Phase 1 — Establish the baseline
- Use an isolated feature branch and record existing local changes. The working tree already has a modified `.gitignore`, four untracked publication logs, and `output/submission/ready-to-send/`. Preserve them.
- Inventory tracked source, fixtures, generated outputs, archived packages, and references. Record exact duplicates and distinguish files required by scripts or documentation.
- Run the server tests using Node.js 24 and `npm ci` in `server/`. Establish the historical verification baseline with `python eval2/camera_ready/verification/verifyHistorical.py` and its documented local SQLite prerequisites.
- Check frozen experiment identities and resumable checkpoint status. Confirm the accepted archive and source manifest can be verified before restructuring paths.

Completion: a recorded test baseline, file inventory, evidence retention rules, and an explicit list of verified removal candidates.

**Phase 1 recorded:** [Baseline and verification gaps](docs/cleanup-phase-1.md) and [inventory and duplicate hashes](docs/cleanup-phase-1-inventory.md). All tracked paths were inventoried, 25 removal candidates verified, and the historical verification completed in a temporary copy with a CSV line-ending correction. Jest recorded one existing live-provider-dependent failure; the remaining 33 suites passed.

### Phase 2 — Repository and tooling cleanup
- Consolidate `.gitignore` rules and ignore confirmed transient LaTeX logs, temporary previews, and other reproducible build products. Keep run logs that are part of research evidence.
- Remove exact-duplicate previews from `archive/publication/final830/proofcheck/` and `rebuild/` only when verified unused and reproducible. The audit found identical `pack-*.png` and `test-*.png` images across both trees.
- Review the 14 identical `svproc.cls` files, duplicated chart and configuration sources, and matching manuscript copies. Keep standalone publication packages, accepted submission files, and any required dependencies intact.
- Align supported runtime configuration with Node.js 24, including `server/Dockerfile`, `server/package.json`, CI, and setup documentation. Review dependency usage and retain any module imported by scripts and tests.
- Expand CI paths beyond `server/**` for code and fixtures in `eval2/` and `models/` consumed by server tests.

Completion: no broken references or missing package files, correct ignore behavior and reproducible installation. Test Docker build and server suite after runtime changes.

**Phase 2 completed:** [Repository and tooling report](docs/cleanup-phase-2.md). Removed 25 verified duplicate previews, consolidated ignore rules, aligned the runtime with Node.js 24, expanded CI and preserved standalone publication packages. Locked dependency installation, the Docker build and offline container check, all 34 Jest suites, and the direct historical verifier passed. The report records the existing dependency audit findings and the historical source recovery gap.

### Phase 3 — Runtime architecture and code simplification
- Review `queryExecutionEngine.js` (844 lines), `ambiguityGate.js` (755), `safetyGuard.js` (452), and `schemaProfiler.js` (373) for duplicated logic and independent responsibilities.
- Begin with small, behavior-preserving changes. Consider separating query orchestration from approval bookkeeping and validation where that removes complexity. Keep the shared query/voice engine and preserve route responses, transcript metadata, error codes, tenant isolation, and nested pipeline safety.
- Trace every removal through actual route entry points, tests, dynamic loads, evaluation runners, and compatibility exports. Keep `queryPipelineService.js` until its fair comparison, targeted evaluation, legacy E2E and test callers are accounted for.
- Reuse existing domain services and validation. Extract helpers only when they simplify callers and can preserve behavior. Avoid broad renames or formatting churn.

Completion: smaller focused modules or demonstrably simpler code, matching API contracts and green Jest tests after each independent change.

**Phase 3 completed:** [Runtime architecture report](docs/cleanup-phase-3.md). Extracted collection-scope validation, domain errors and write-approval execution from the shared engine, retained the compatibility shim and reviewed the ambiguity, safety and schema services. Both full Jest runs and the historical verifier passed. Future camera-ready runs use a new protocol identity and fingerprint the extracted services.

### Phase 4 — Research tooling and documentation
- Review the legacy aggregation, E2E, fair comparison, targeted rerun, kappa and safety runners for overlapping record parsing and CLI validation. Consolidate only when protocol semantics match. The uniform fair benchmark uses `executeQueryUnderProtocol`, while targeted reruns and E2E have distinct outcome logic.
- Preserve all accepted evidence and study bundles, including the 71-file `accepted-baseline.zip`, `SHA256SUMS`, freeze files, original run records, benchmark data, and report-linked outputs. Result directories may contain executable verifiers, tests, and source code.
- A source fingerprint in `eval2/camera_ready/run.js` includes server files and the lockfile. Existing checkpoints reject mismatches. Keep historical frozen sources accessible and unchanged, or run future extensions against a separately versioned protocol with a fresh checkpoint. Never modify a recorded fingerprint to force a resume.
- Update repository navigation, setup and reproduction documentation to point to canonical files and retained history. Keep `manuscript/main.tex` as the accepted source.

Completion: historical verification remains reproducible, studies still have runnable entry points, and documentation identifies current sources and results.

**Phase 4 completed:** [Research tooling and documentation report](docs/cleanup-phase-4.md). Consolidated matching runner input and credential validation, retained distinct evaluation protocols, and added the [research tooling guide](docs/research/tooling.md). The original archive and study evidence were verified. All 34 Jest suites, historical verification and 24 execution-study tests passed.

### Phase 5 — Verification and handoff
- Run the full server Jest suite (`npm test` from `server/`) after each code phase. Run tests with coverage as a final diagnostic where useful.
- Verify protected route cookie authentication, query and voice flows, tenant isolation, replay checks, and unsafe nested aggregation rejection. Check any changed routes against `docs/API.md`.
- Run relevant offline `node --test` suites from the execution-correctness and execution-sensitivity study directories. Use explicit paths on Windows where glob expansion is unavailable.
- Rerun the documented historical verifier and check study result hashes and submission file completeness. The historical wrapper uses temporary LF copies to avoid Windows line-ending issues. Record any unavailable local SQLite prerequisite as a verification gap.
- Review the cumulative diff for accidental evidence changes, missing imports, broken documentation links, and unplanned deletions. Prepare small reviewable commits using repository conventions and a draft PR with test outcomes.

Completion: a maintainable repository, preserved evidence, transparent deletion inventory, green applicable tests, and a traceable change history.

**Phase 5 verification completed:** [Verification and handoff report](docs/cleanup-phase-5.md). All 34 Jest suites, 24 execution-study tests, both independent historical and sensitivity verifiers, and the submission package integrity checks passed. Coverage and the remaining historical source recovery gap are recorded in the report. The cumulative cleanup is organized into reviewable commits.

## Acceptance criteria
- Every removed file has a verified redundant, obsolete, or reproducible purpose and no remaining required caller or reference. Existing working changes are preserved.
- Application behavior, public API contracts, security controls, and accepted research claims remain consistent.
- Benchmark generations, clarification protocol versions, historical experiment identities, and final publication packages can be traced to the original artifacts.
- Setup, CI, and Docker are compatible with the chosen Node.js 24 environment.
- Independent phases have verifiable outcomes. Any missing prerequisite, unresolved link or failed check is recorded before completion.
