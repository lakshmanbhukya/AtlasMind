# Phase 23 security evaluation

15 December 2026 · Offline review for Reviewer 2

## Accepted evidence

Counting [saved outcomes](../../eval2/results/safety_eval_results.jsonl) by type, category and decision reproduces the following author-designed results. The [runner](../../eval2/runners/safety_eval.js#L398) dispatches collection names separately.

| Input | Rejected as expected | Allowed as expected |
|---|---:|---:|
| Aggregation pipelines | 128/128 | 119/119 |
| Standalone collection names | 7/7 | 5/5 |
| Total validator cases | 135/135 | 124/124 |

The five separate approval checks all recorded rejection. They covered session mismatch, duplicate approval, signature modification, post-signing revalidation and expiration.

For Phase 29, use **259 validator cases** in the manuscript. Of these, 247 were pipelines. The [historical table](../../eval2/results/tables/tab_safety_matrix.tex) gives 259 in its caption but 243 in its footnote, and its listed adversarial subgroups sum to 119. Use the record totals above. The accepted files and overall rates are unchanged.

## Current regression checks

On Node.js 24.17.0, 51 tests passed in seven suites. Run from `server/` with

```powershell
node node_modules/jest/bin/jest.js --runInBand --silent '(/|\\)(cameraReadyNestedReads|encryption|connections|fewShotIsolation|queryApprove|queryExecutionEngine|nestedStageSafety)\.test\.js$'
```

- Connection tests cover matching and mismatched cookie identities. Few-shot tests cover connection-specific example filtering and shared seeds. Approval route and engine tests exercise duplicate approval handling.
- Existing nested-stage tests cover rejection and acceptance. [Three new cases](../../server/src/__tests__/cameraReadyNestedReads.test.js) check that valid nested reads retain their structure and requested limit. They contribute no additional observations to the accepted benchmark.
- Encryption tests cover CBC round trips, key configuration and deterministic hashing. They provide no evidence for a new storage format.

These checks do not establish live multi-tenant isolation, concurrent approval behavior across processes or database execution correctness. Independent assessment and automated adversarial generation remain deferred. No independent results were supplied or reviewer contacted. A future reviewer should define expected outcomes independently and report coverage separately.

## Proposed storage migration

The [connection route](../../server/src/routes/connections.js#L89) derives the connection ID from the original URI. The [pool](../../server/src/services/userDbPool.js#L72) reads the stored URI through the [CBC utility](../../server/src/utils/encryption.js), which expects two hexadecimal fields separated by a colon. CBC alone provides no authentication. [OWASP recommends authenticated encryption](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html).

1. Specify a versioned AES-256-GCM record with key ID, unique nonce per key, ciphertext and authentication tag. Authenticate the version, key ID and stable connection ID as associated data. Use a separate managed key and define per-key usage limits.
2. Deploy readers for both formats before enabling new writes. Recognize only the exact legacy format for CBC. Reject unknown versions or failed authentication without fallback. Release plaintext only after verification.
3. Rehearse mixed-format reads, key rotation, interrupted updates and restore on synthetic fixtures. Preserve IDs and verify that the decoded URI hashes to the existing ID before conversion. This consistency check cannot establish historical authenticity.
4. In a separately approved migration, replace records conditionally only if unchanged, count remaining legacy records and retain recovery keys through the backup window. After new writes start, rollback requires a dual-format reader. Retire CBC only after verifying recovery.

No production data was migrated. The proposed format and rollout are untested.
