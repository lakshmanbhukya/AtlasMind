# Phase 25A feasibility audit · 15 December 2026

Offline replay is feasible with new fixed fixtures. No generation, MongoDB execution or comparison took place. Run `node eval2/camera_ready/results/execution-correctness/audit.cjs` from the repository root to recompute and verify [inventory.json](inventory.json). The audit opens SQLite read-only. It checks binary SHA-256 against [analysis sources](../analysis/summary.json), verifies frozen question, subset, schema and reference hashes with LF normalization, and records local scorer and fixture hashes. File IDs identify the source for each outcome. Within a file, all IDs except those listed as unresolved have nonempty final pipelines.

| Model | Condition | Outcomes | Pipelines | Unresolved | Approved IDs with pipeline | Failed attempts |
|---|---|---:|---:|---:|---:|---:|
| 120B | C0a | 100 | 100 | 0 | 81 | 1 |
| 120B | C0b | 100 | 100 | 0 | 81 | 2 |
| 120B | C2 | 100 | 97 | 3 | 81 | 1 |
| 20B | C0a | 25 | 25 | 0 | 25 | 0 |
| 20B | C0b | 25 | 25 | 0 | 25 | 0 |
| 20B | C2 | 25 | 25 | 0 | 25 | 1 |

All ten checkpoints matched. Each group had zero missing, extra or duplicate IDs. Model, condition, human label, database, scope and generated collection matched the frozen inputs. The five failed attempts are separate from outcomes. Of 372 saved pipelines, 318 have references across both models and all conditions. These are repeated observations on 81 distinct questions. Availability alone says nothing about validity or correctness.

| Database / collection | IDs | Approved ambiguous | Approved clear | Excluded ambiguous | Excluded clear |
|---|---:|---:|---:|---:|---:|
| sample_supplies / sales | 81 | 22 | 46 | 0 | 13 |
| sample_analytics / transactions | 18 | 12 | 0 | 3 | 3 |
| sample_mflix / movies | 1 | 1 | 0 | 0 | 0 |

The 120B comparison can cover 35/38 ambiguous and 46/62 clear questions. All three unresolved C2 outcomes (analytics-0185, analytics-0187, analytics-0188) fall outside reference coverage. Keep them visible in full-cohort reporting because restricting to approved references removes every unresolved case. The 20B subset shares 25 approved supplies IDs with 120B (10 ambiguous and 15 clear). Use only this intersection for model comparisons.

## Resources and limitations

Node 24.17.0 with node:sqlite and the server MongoDB driver 6.21.0 are available. PATH contains mongod 8.0.8 and mongosh 2.5.0. No running mongod was visible. Service status was inaccessible. No existing database was contacted. The archived schema describes fields. No usable frozen document dump was identified in the project.

The [reference checks](../../benchmark/verify_references.mongo.js) use four receipts, two transaction documents and four film records. Different product leaders for revenue and quantity, split item predicates, midnight boundaries, grouped versus individual trades and a highly rated series discriminate some errors. Both fully specified stores are Denver, and the highest unit price and highest gross revenue both favor backpack. Sparse dates and few products leave filters and top-ten cutoffs weakly tested. Prior checks of 81 references establish no candidate accuracy.

For step 2, prepare deterministic synthetic variants from approved intents and schema, including contrasting stores, price and revenue leaders, cutoff ties and nonempty filter controls. Use a disposable loopback MongoDB instance with its own data directory and read-only replay access. Preserve BSON types through Extended JSON. Freeze provenance, hashes, versions, scope, exclusions, alias mapping and comparison rules before evaluation. The [scorer](../../score.js) requires fixed_mongodb provenance, a snapshot ID, executed rows, identity fields and ranked metricValue. Ambiguous mappings need explicit handling. Check references first, then validate and replay unchanged final pipelines. Agreement on finite fixtures cannot establish general semantic equivalence.

The author reports manual voice and typed frontend checks covering collection selection, clarification cards, metric selection and direct clear requests. These observations provide functional context only. They yield no participant measures, detection guarantees or accuracy estimates.
