# Phase 06 correctness scoring

The [extension scorer](../../eval2/camera_ready/score.js) uses the [Phase 05 reference manifest](../../eval2/camera_ready/benchmark/reference_manifest.jsonl). It reports pipeline shape and fixed-data execution separately. The 19 manifest exclusions stay in the experiment for metrics such as clarification and interaction cost. They remain unscored for semantic correctness. This scorer covers the 100 frozen IDs. The historical 100-query and separate 25-query runners still use their original scoring code.

## Pipeline shape

`scorePipeline(queryId, pipeline)` reports `matched` for a reviewed reference shape, `differs` for another shape, `missing` for no pipeline, `invalid` for a malformed stage envelope, and `unscored` when the manifest has no reference. The shape comparison normalizes MongoDB Extended JSON and recognizes conjunctions written as adjacent match stages, explicit `$and`, or independent predicates in one stage. It preserves stage order and sort-key precedence. It handles the reviewed shape and these limited rewrites. MongoDB execution and general semantic equivalence require separate evidence.

Archived static audit across the 300 existing condition records yielded 221 different shapes, 48 excluded shapes and 31 missing pipelines. All 81 reference shapes matched, and none of the match-all/limit-ten placeholders matched. Keep these shape counts out of correctness results. In particular, an equivalent pipeline can have a different shape when it uses a projection or an alternative predicate.

## Fixed MongoDB output

`getReference(queryId)` supplies the collection and the Extended JSON reference pipeline. The evaluation runner runs the candidate and the reference on the same fixed MongoDB snapshot and passes the rows to `scoreExecution(queryId, evidence)`. It must record provenance accurately by supplying `source: 'fixed_mongodb'` and a nonempty `snapshotId` identifying that snapshot. Each side supplies `{ status: 'executed', rows }` on success. A missing, errored, or uncanonicalizable result is unscored with a reason. An executed empty array represents zero result rows. Mock output is unscored.

- Purchase filters compare unordered membership using the purchase `_id`. This allows equivalent projections that preserve purchase identity. It does not assess the projected fields or their presentation.
- Rankings compare the identity fields and exact finite numeric `metricValue` in the reference order. The caller maps aliases to canonical fields when their meaning is established. The scorer keeps typed BSON identities and treats equal decimal representations such as `50` and Decimal128 `50.00` as equal. Rows with equal metrics may be reordered.
- The scorer uses the manifest limit, including the reference default of ten when the query supplies no count. The runner can omit the final reference limit to retain eligible identities tied at the cutoff. It may assert `reference.includesBoundaryTies: true` only when the rows include all identities tied at that cutoff. A different identity with the same cutoff metric is unscored when the available reference rows cannot establish tie membership. Apply a shared protocol for default limits before comparing inference runs.

## Verification

From `server/`, run the [Jest checks](../../server/src/__tests__/cameraReadyScoring.test.js).

```powershell
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/__tests__/cameraReadyScoring.test.js
```

Set `ATLASMIND_SCORING_FIXTURE_URI` to a disposable local MongoDB instance to include the test that executes both pipelines against the same synthetic documents. That test covers cross-item false matches, semantically equivalent shapes, empty results against a nonempty reference and reversed ranking order. Unit checks also cover unavailable results, mock provenance, purchase identity, Decimal128 and ranking ties. The fixed fixture demonstrates scorer behavior. The historical full datasets and paired result rows were unavailable, so historical execution equivalence remains unverified.
