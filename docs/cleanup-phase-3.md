# Cleanup Phase 3 runtime architecture

## Changes

The runtime cleanup continues on `codex/cleanup-phase-1` with the earlier cleanup changes in the working tree.

| Module | Responsibility | Lines after cleanup |
| --- | --- | ---: |
| `queryExecutionEngine.js` | Natural-language query orchestration, evaluation diagnostics and shared query/voice interface | 648 |
| `collectionScope.js` | Requested collection validation and effective scope calculation | 90 |
| `queryEngineErrors.js` | Shared domain error hierarchy | 64 |
| `writeApprovalService.js` | Approval token signing, verification, replay protection, execution and history | 171 |

The execution engine decreased from 927 to 648 lines. Both engine methods share parameter normalization, and the unused `checkDeterministicAmbiguity` import was removed. The engine continues to export the existing methods, scope validator and error classes. The routes continue to own their HTTP response mapping and voice transcript metadata.

## Review and retention decisions

- `ambiguityGate.js` includes trigger matching, binding heuristics, metrics and clarification validation. Its model-question and user-answer validators have different inputs and validation rules. The gate is used directly by the research scripts, verification tools and Jest suites. Its behavior and exports were retained.
- `safetyGuard.js` validates collection references, recursive stage structure and operator restrictions. The hard-deny traversal and write-operator traversal have distinct error precedence and approval semantics. Existing tests cover nested reads and writes, cross-scope collection references and forbidden code execution. Both traversals were retained.
- `schemaProfiler.js` handles BSON type inference, field extraction, schema snapshots, caching and prompt formatting. Its top-level, nested document and array sample representations differ, and its schema collection filters differ from the requested-scope filters. Existing formatting and sampling were preserved.
- `queryPipelineService.js` remains necessary for `run_fair_comparison.js`, `run_targeted_reeval.js`, `e2e_eval.js` and the query pipeline, scope, clarification and benchmark tests. The camera-ready runner and query/voice routes use the engine directly. The compatibility shim remains the legacy entry point.

## Verification

| Check | Result |
| --- | --- |
| Node.js | v24.17.0 |
| `npm test` after runtime extraction | 34 suites passed, 302 tests passed, 2 skipped |
| `npm test` after runner fingerprint update | 34 suites passed, 302 tests passed, 2 skipped |
| `python eval2/camera_ready/verification/verifyHistorical.py` | Passed, including archive, SQLite hashes, Phase 32 and legacy runner audit |
| `git diff --check` | Passed |

The test suite exercises the shared query/voice route flow, cookie authorization, approval token ownership and replay rejection, tenant scope validation, nested pipeline safety, evaluation diagnostics and the resumable runner with mocked generation.

## Research reproducibility

The runtime extraction changes the engine source fingerprint. The current camera-ready runner identifies new runs as `camera-ready-extension-v2` and includes the three new modules in its fingerprint list. Use fresh checkpoint files for new runs. Historical v1 checkpoint identities, accepted artifacts and recorded evidence were preserved. The historical source recovery gap noted in Phase 1 remains open. See [resumable runner documentation](research/resumable-runner.md).
