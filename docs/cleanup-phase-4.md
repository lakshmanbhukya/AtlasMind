# Cleanup Phase 4 research tooling and documentation

## Changes

- Introduced `eval2/runners/runnerInputs.js` for the identical strict JSONL readers in aggregation, E2E, targeted repair, fair comparison and annotation tooling. The helper preserves whole-file trimming, empty-line filtering and JSON parse failures.
- Consolidated the identical single-Groq-key validation used by fair comparison and targeted repair, preserving each runner's public export and credential-safe error messages.
- Reused the existing E2E ground-truth map loader in the targeted rerun. Its selection criteria, label-drift tracking, estimation, supersession and outcome rules remain specific to targeted repair.
- Added the [research tooling guide](research/tooling.md) and updated repository navigation, setup and baseline verification instructions. The guide links current study entry points to their recorded outputs and distinguishes historical reproduction from new generation runs.

## Runner review

| Runner | Retention decision |
| --- | --- |
| Aggregation | Shared strict JSONL parsing. Retained ground-truth validation, active-record filtering, statistics and output formats. |
| E2E | Shared strict input parsing. Kept tolerant append-log checkpoint scanning, C0/C2 configuration selection and oracle semantics. |
| Fair comparison | Shared key validation and benchmark input parsing. Kept duplicate and compatibility checks on resumed records and the uniform `executeQueryUnderProtocol` simulator. |
| Targeted rerun | Shared key validation, JSONL parsing and ground-truth map loader. Kept repair selection, confirmation, provider checks, scoring and supersession. |
| Kappa | Shared JSONL parsing. Retained CSV parsing, annotation rules, agreement calculations and explicit merge workflow. |
| Gate | Its parser rejects internal blank records. Retained this stricter input behavior and the deterministic measurement code. |
| Safety and integrity | Safety generates cases in code and has no matching input parser. Integrity counts malformed traces individually, so its scanner remains separate. |

CLI options select different study protocols and have different defaults. The review retained their existing contracts. The legacy fair CLI accepts `--sample` and `--limit`, E2E supports `--model` and `--config`, targeted repair has its confirmation and secondary-model switches, and kappa has validation and merge switches. The guide specifies the 25-query sample explicitly because the fair runner defaults to the 100-query E2E subset. The offline targeted estimation example skips the otherwise optional live provider catalog check.

## Historical evidence

The historical verifier now restores five additional modified runner and benchmark files from the original archive in its temporary checkout. Together with the previously revised files, the ten archived source and configuration paths and the other 61 verified files reproduce the Phase 25A checks. The original archive and its SHA-256 manifest, recorded results, study bundles, checkpoint identities and accepted manuscript were preserved. The camera-ready runner's v2 protocol and fingerprinted sources were left intact. Historical v1 checkpoints still require their matching source and run settings, with the existing source recovery gap documented in [Phase 1](cleanup-phase-1.md).

## Verification

| Check | Result |
| --- | --- |
| Node.js | v24.17.0 |
| `npm test` | 34 suites passed, 302 tests passed, 2 skipped |
| Historical verifier | Passed, including 71 archived members, 10 SQLite hashes, 12 execution batches, Phase 32 counts and the current runner integrity audit |
| Execution-correctness offline and local fixture tests | 16 passed |
| Execution-sensitivity offline tests | 8 passed |
| Camera-ready runner help | Passed |
| Kappa label validation | Passed, zero discrepancies |
| Targeted offline estimation | Passed, 187 selected initial calls and 17 label flips |
| Local links in revised navigation and guide | All resolved |

No new model evaluation was performed. The offline targeted estimate uses saved benchmark inputs. The accepted baseline and study result directories have no Phase 4 changes.
