# Reproduction and verification

Use Windows with Node 24.17.0, the server lockfile dependencies (MongoDB driver 6.21.0) and mongod 8.0.8 on PATH. Keep the local SQLite files named by the inventory. Each live command launches a fresh authenticated mongod on an ephemeral loopback port, seeds synthetic data, verifies the inserted records, reads under a separate account and removes the temporary database on exit. No application connection settings are used.

From the repository root, verify the existing inventory, frozen hashes, saved keys and comparisons, then run the tests.

~~~powershell
node eval2/camera_ready/results/execution-correctness/audit.cjs
Set-Location eval2/camera_ready/results/execution-correctness
node -e "require('./study.cjs').verify()"
node compare.cjs
node --test --test-reporter=spec compare.test.cjs
~~~

For a fresh reproduction use a separate copy with the same relative paths, original checkpoint files and no run-001 folder. From this results directory run the following in sequence, stopping on any error.

1. Run `node study.cjs` to freeze the manifest and `node references.cjs` to execute the references. Inspect reference-check.json and verify the 162 nonempty results, 19 exclusions and two invariant prefixes. Record the inspection in run-001/reference-review.md before replay.
2. Run `node replay.cjs` for the 12 batches. The same command resumes missing batches and checks completed keys and hashes. A failed server read is a completed attempt. Preserve partial or corrupt files for investigation in a separate copy. Never overwrite an existing experiment.
3. Run `node --test --test-reporter=spec compare.test.cjs`, then `node compare.cjs --write` once and `node compare.cjs` to recheck. Batch rows use canonical Extended JSON. Candidate pipelines are identified by source SQLite file, query ID, final step and SHA-256 over JSON.stringify of that pipeline. The guard validates a clone. Its optional appended limit is not part of the executed pipeline. The frozen protocol requires literal stored stages.
4. Compare keys and decisions, allowing for possible ordering variation in unsorted MongoDB outputs. The reference and batch checksums identify this particular run. No statistical analysis is included in these steps.
