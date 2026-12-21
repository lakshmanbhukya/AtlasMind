# Research tooling and reproduction

Use Node.js 24 and install the locked server dependencies with `npm ci --prefix server` from the repository root. Python 3 is required for historical verification. See the [setup guide](../SETUP.md) for local configuration.

## Accepted evidence and historical runs

The canonical manuscript is [manuscript/main.tex](../../manuscript/main.tex). The [accepted archive and verification guide](accepted-baseline.md) identifies the frozen 71-file package and the recorded inputs. Use `python eval2/camera_ready/verification/verifyHistorical.py` to verify the archive and results, with the original local SQLite files listed in the [execution inventory](../../eval2/camera_ready/results/execution-correctness/inventory.json).

The following commands are relative to the repository root. Run regenerations in a disposable copy with the appropriate historical sources and dependencies. Several scripts write directly into benchmark or results directories.

| Runner | Study and recorded outputs | Entry point |
| --- | --- | --- |
| [Agreement](../../eval2/benchmark/kappa.js) | 330 annotated queries, agreement and labeling checks | `node eval2/benchmark/kappa.js --validate` |
| [Gate](../../eval2/runners/gate_eval.js) | 318 scored queries, [gate traces](../../eval2/results/gate_eval_results.jsonl) | `node eval2/runners/gate_eval.js` |
| [Legacy E2E](../../eval2/runners/e2e_eval.js) | 100-query study, [300 recorded traces](../../eval2/results/e2e_raw.jsonl) including targeted repairs | `node eval2/runners/e2e_eval.js --model openai/gpt-oss-120b --config all` |
| [Targeted repair](../../eval2/runners/run_targeted_reeval.js) | Repairs selected configurations and records supersession, using the E2E outcome logic | `node eval2/runners/run_targeted_reeval.js` estimates costs and may check the provider catalog. `--confirm` enables live inference. |
| [Fair comparison](../../eval2/runners/run_benchmark_comparison.js) | Separate 25-query one-turn comparison, [records](../../eval2/results/fair_comparison_records.jsonl) | `node eval2/runners/run_benchmark_comparison.js --sample eval2/benchmark/balanced_sample.jsonl --limit 25` |
| [Safety](../../eval2/runners/safety_eval.js) | Author-written adversarial, benign and replay cases, [safety traces](../../eval2/results/safety_eval_results.jsonl) | `node eval2/runners/safety_eval.js` |
| [Aggregation](../../eval2/runners/aggregate.js) | Saved traces to [summaries and LaTeX tables](../../eval2/results/) | `node eval2/runners/aggregate.js` |

E2E, confirmed targeted repair and fair comparison require Groq access. E2E's `all` option represents its legacy C0/C2 configurations. The targeted rerun has its own C0a/C0b/C2 selection and repair rules; accepted E2E records capture both stages. The fair comparison uses `executeQueryUnderProtocol` and a uniform simulated clarification policy. See the [configuration reconciliation](configuration.md) for the actual accepted run settings and limitations. The separate [exploratory model runs](../../models/README.md) use 25 distinct supply queries across three configurations with provider-specific settings.

Offline targeted estimation is available with `node -e "require('./eval2/runners/run_targeted_reeval').runTargetedRerun({confirm:false,skipLiveCheck:true})"`.

The [archived reproduction guide](../../eval2/reproducibility/REPRODUCIBILITY.md) records the original instructions. Use the archive's original runner copies when reproducing historical identities. The current runners include maintenance changes made after acceptance.

## Camera-ready studies

New generation runs use the [versioned resumable runner](resumable-runner.md) with fresh checkpoints. Offline and replay studies retain their programs alongside their outputs.

| Study | Commands and evidence |
| --- | --- |
| Execution correctness | [Run 001 reproduction](../../eval2/camera_ready/results/execution-correctness/run-001/reproduce.md), [study report](execution-correctness.md) |
| Execution sensitivity | [Run 001 reproduction](../../eval2/camera_ready/results/execution-sensitivity/run-001/reproduce.md), [study report](execution-sensitivity.md) |
| Schema sample sensitivity | [Results and instructions](../../eval2/camera_ready/results/schema-sampling/README.md) |
| Proximity sensitivity | [Study report](proximity-sensitivity.md) |
| Verifier ablation | [Results and instructions](../../eval2/camera_ready/results/verifier-ablation/README.md) |
| Semantic investigation | [Study report](semantic-investigation.md) |
| Security evaluation | [Study report](security-evaluation.md) |
| Human study | [Study protocol and status](human-study.md) |

Historical source recovery and checkpoint prerequisites are described in the [cleanup baseline](../cleanup-phase-1.md) and [resumable runner guide](resumable-runner.md). Preserve frozen files, input hashes, run logs and checkpoints when reproducing a study.
