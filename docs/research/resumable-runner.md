# Phase 10 resumable runner

The runner applies the verified one-turn protocol to the frozen 100-query population with the stored schema snapshot. It uses a single Groq model per checkpoint, with fallback disabled. It runs the requested condition's gate, verifier and pipeline validator. Database execution and history writes are disabled for these generation records, so the execution-equivalence score is unscored. The separate scorer supports comparisons when fixed MongoDB evidence is available. [Runner](../../eval2/camera_ready/run.js) · [Framework verification](framework-verification.md) · [Correctness scoring](correctness-scoring.md)

## Commands

Use Node.js 24 and the server dependencies. The help command runs offline. A live batch uses `GROQ_API_KEY` from the environment or `server/.env`. Start live requests after the model and budget review in Phase 14.

The repository cleanup updated the root engine declaration in the server lockfile. Its SHA-256 changed, so the existing scored checkpoints require the historical lockfile and the matching source, runtime and model settings. The freeze's lockfile is available in the [accepted archive](../../eval2/camera_ready/baseline/accepted-baseline.zip) and in the pre-cleanup commit `b9539ce6661563600331e52a0384e236fcc28980`. Use a separate historical checkout for reproduction. New experiments using changed source fingerprints require a separately versioned protocol and fresh checkpoints.

Runtime cleanup moved collection scope, domain errors and write approvals into separate services. The current runner uses `camera-ready-extension-v2` and fingerprints all three extracted modules. Use fresh checkpoint filenames for this version. Historical v1 runs retain their original identity and recorded fingerprints.

```powershell
node eval2/camera_ready/run.js --help
node eval2/camera_ready/run.js --model openai/gpt-oss-120b --condition C2 --offset 0 --limit 5 --output eval2/camera_ready/results/120b-c2.sqlite
node eval2/camera_ready/run.js --model openai/gpt-oss-120b --condition C2 --offset 0 --limit 5 --output eval2/camera_ready/results/120b-c2.sqlite --resume
```

The offset is zero-based in frozen benchmark order. The limit defaults to five, and the query deadline defaults to 240 seconds across initial and follow-up requests. To move to another slice of the same run, change the offset or limit and keep `--resume`. Run batches sequentially across output files to respect the shared provider quota. Use a distinct filename for each model and condition.

## Checkpoint and outcomes

Each output is a SQLite file directly under `eval2/camera_ready/results/`. A fresh run requires a new filename. Resume checks protocol and input fingerprints, runtime, model, condition, timeout, and query IDs. It reuses the original prompt date. The file stores one completed outcome per query ID and commits each outcome before starting another. A SQLite write lock protects lookup and commit when two processes try to use the same file. A hard stop can replay the one in-flight query if its result never committed.

The `outcomes` table stores rejected, unresolved, malformed and successful model responses with component traces and pipeline scoring. The `failures` table keeps retryable and operational failures by attempt, including partial request traces when a follow-up fails. Timeouts and absent responses leave those IDs pending for a later resume. An exhausted rate limit, interruption, or other request error stops the batch after saving the attempt. Provider retries occur inside the request deadline, and the runner records a rate limit that outlasts those retries. The process exits with code 2 for a batch with failures or an interruption, and code 1 for setup or checkpoint errors.

Request traces include the recorded model ID, prompt example IDs, usage, timings, and gate, compliance and validation diagnostics. They count engine steps. Exact transport call counts, including SDK retries and JSON-mode probes, are outside this log. Checkpoint files are ignored by Git.

Use SQLite to inspect outcomes and failures. The following Node command reads completed records as JSON lines.

```powershell
node -e "const db = new (require('node:sqlite').DatabaseSync)(process.argv[1], {readOnly:true}); for(const row of db.prepare('SELECT record FROM outcomes ORDER BY rowid').iterate()) console.log(row.record)" eval2/camera_ready/results/120b-c2.sqlite
```

## Offline verification

The tests cover abrupt exit and recovery, graceful interruption, deadlines, rate limits, missing and malformed model responses, mismatched resumes, historical path rejection, duplicate rejection, and writer contention. A mocked Groq transport drives the real query engine and checks prompt provenance, the extended gate and verifier, pipeline validation, and the absence of database execution and history writes. [Runner tests](../../server/src/__tests__/cameraReadyRunner.test.js)
