# Phase 11 proximity sensitivity

The offline sweep varied the extended gate's inclusive token distance from 1 to 5. Each setting used the same annotated gate benchmark, scoped schema snapshot, trigger terms, field-binding rules and collocation guards. The replay covered all 330 queries. Scoring excluded the 12 `OOS_UNSCORED` cases and counted a scored query as ambiguous when `humanAmbiguous` and `scopeCapable` were both true. This yielded 69 ambiguous and 249 clear queries. The threshold-3 reference matched all 330 archived extended-gate decisions. [Benchmark](../../eval2/benchmark/test_split.jsonl) · [Schema snapshot](../../eval2/schemas/schemas_snapshot.json) · [Archived decisions](../../eval2/results/gate_eval_results.jsonl)

| Threshold (tokens) | TP | FP | TN | FN | Recall | Precision | F1 | Unnecessary clarification rate |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 38 | 42 | 207 | 31 | 55.1% | 47.5% | 51.0% | 16.9% |
| 2 | 38 | 38 | 211 | 31 | 55.1% | 50.0% | 52.4% | 15.3% |
| **3 (historical)** | **38** | **35** | **214** | **31** | **55.1%** | **52.1%** | **53.5%** | **14.1%** |
| 4 | 37 | 34 | 215 | 32 | 53.6% | 52.1% | 52.9% | 13.7% |
| 5 | 37 | 33 | 216 | 32 | 53.6% | 52.9% | 53.2% | 13.3% |

An `ASK` decision is positive. Recall divides true positives by 69. Precision divides true positives by scored `ASK` decisions. F1 is the harmonic mean of recall and precision. The unnecessary clarification rate divides false positives by 249. The result artifact records full-precision metrics, input hashes, and the IDs and decisions of all queries affected by the sweep. [Results](../../eval2/camera_ready/results/proximity/summary.json)

Threshold 3 had the highest observed F1 on this benchmark. The narrower thresholds added false positives with the same recall. Threshold 5 removed two unnecessary clarifications relative to threshold 3 and suppressed clarification for `mflix-0319`, which asks which films performed worst across audience and critic measures. That was the only scored ambiguous query whose decision changed. Paraphrase and aggregation-grain recall stayed at zero. The ranking describes these fixed queries and schemas. Generalization and downstream query correctness remain unmeasured by this sweep. [Results](../../eval2/camera_ready/results/proximity/summary.json) · [Gate benchmark audit](artifact-audit.md)

From the repository root, run `node eval2/camera_ready/verification/proximitySensitivity.js` to regenerate the report. The sweep runs in process on Node.js 24 with no model inference or database connection. [Sweep script](../../eval2/camera_ready/verification/proximitySensitivity.js)
