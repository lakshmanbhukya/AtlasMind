# Phase 04 benchmark label reconciliation

The [frozen benchmark](../../eval2/camera_ready/benchmark/queries.jsonl) contains the 100 accepted end-to-end query IDs in their original order. Use `humanAmbiguous` for both extension simulation and scoring. The verified split is 38 ambiguous and 62 clear across 81 supplies, 18 analytics and one movie query. The `category` and `originalGptCategory` fields retain the historical strata. The `labelerA` and `labelerB` fields come from the merged test split, with absent second labels recorded as null. The historical `goldCandidate` and `goldPipeline` are carried forward for Phase 05 review. Keep them out of generation prompts and validate them before using them as reference outcomes.

## Evidence and label rule

The ID join reconciles the [original subset](../../eval2/benchmark/e2e_subset.jsonl), [annotation sheet](../../eval2/benchmark/labeling_sheet.csv), [merged test split](../../eval2/benchmark/test_split.jsonl) and [accepted records](../../eval2/results/e2e_raw.jsonl) from the [Phase 02 archive](accepted-baseline.md). The [historical merge rule](../../eval2/benchmark/kappa.js) uses a recorded `finalLabel` when present and otherwise uses Labeler A. The effective decision matches the test split and the accepted `annotatorAmbiguous` field in all 300 records, one per ID and condition. None of the six [adjudication IDs](../../eval2/benchmark/needs_human_decision.csv) appears in this subset. The sole movie query, `mflix-0312`, has matching ambiguous labels in the merged split and the [relabel pass](../../eval2/benchmark/b_relabel.csv).

All 100 original subset flags match the design labels. The 17 changes below are from design-ambiguous to annotator-clear. Each has Labeler A = 0 in the annotation sheet and an empty Labeler B field, final decision and rationale. The same clear decisions appear in the merge commit `85501d7`. Several of the questions use open-ended terms, and the available annotations provide no query-level rationale for these decisions. The freeze preserves the recorded human decisions and the accepted comparison basis.

| Query ID | Design stratum | Recorded C2 clarification |
| --- | --- | --- |
| `supplies-0071` | Lexical | Strict offered option |
| `supplies-0073` | Lexical | Strict offered option |
| `supplies-0074` | Lexical | Strict offered option |
| `supplies-0075` | Lexical | Strict offered option |
| `supplies-0077` | Lexical | Strict offered option |
| `supplies-0079` | Lexical | Strict offered option |
| `supplies-0080` | Lexical | Strict offered option |
| `supplies-0084` | Lexical | Strict offered option |
| `supplies-0085` | Lexical | Strict offered option |
| `supplies-0087` | Lexical | Strict offered option |
| `supplies-0090` | Lexical | Strict offered option |
| `supplies-0092` | Lexical | Strict offered option |
| `supplies-0093` | Lexical | Strict offered option |
| `supplies-0099` | Paraphrase | None |
| `analytics-0211` | Paraphrase | None |
| `analytics-0213` | Paraphrase | None |
| `analytics-0219` | Paraphrase | None |

The earlier log at commit `d971a54` records the 55/45 design split under `humanAmbiguous`. Joined on ID and condition, all 300 earlier rows match the archived run's design labels and retain the same clarification treatments, pipelines and recorded outcomes. The archived records add the annotation labels and change 29 saved silent-assumption flags. Thirteen of the 17 reclassified IDs received a strict offered-option response in historical C2. The four paraphrases received no clarification in C2. The extension will give those 17 IDs clear-query handling whenever a clarification occurs. This protocol difference matters when comparing the extension to the historical run.

## Reproduce the checks

From the repository root, use Python 3 with the standard library.

```powershell
python eval2/camera_ready/benchmark/reconcile_labels.py
```

The [reconciliation script](../../eval2/camera_ready/benchmark/reconcile_labels.py) checks the four source hashes against the Phase 02 manifest, validates the join, and compares the resulting JSONL to the saved file. Pass `--write` to regenerate it. The SHA-256 of the canonical UTF-8 file with LF endings is `9366a6e60b2abb93c20b1cd6d07cde48b70dfd3fe9a1927e099bcfaeaafae9a9`.
