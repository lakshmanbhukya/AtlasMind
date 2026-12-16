# AMB-MQL review extension

This record accompanies the nine-page revision. The earlier Phase 33 audit and Phase 34 package refer to the ten-page draft. The accepted data and prior submissions are separate. No new participant data were collected.

## Reproduction

From the repository root with the archived checkpoints available, use Python 3.13, scikit-learn 1.6.1 and Node.js 24.17.0.

~~~powershell
python eval2/camera_ready/verification/revision.py
node eval2/camera_ready/verification/revision.cjs
node eval2/camera_ready/verification/checkHumanStudy.js
~~~

[Row-level results](../../eval2/camera_ready/results/revision/) include the 318 decisions, 243 question-condition rescoring records, 105 candidates and corresponding verifier decisions. These scripts regenerate only the new derived files. The source data are the [semantic investigation](../../eval2/camera_ready/results/semantic/summary.json), the [synthetic replay](../../eval2/camera_ready/results/execution-correctness/run-001/) and its named SQLite sources.

## Reviewer 1

The three folds each train on two databases and evaluate the third. The classifiers use scikit-learn defaults except for the parameters in [revision.py](../../eval2/camera_ready/verification/revision.py). Combined means contextual gate OR positive three-neighbor prediction OR an interval cue without a digit or an explicit daily, weekly, monthly or yearly interval. The contextual decisions already include the extended gate. Only the fitted classifiers are database-held-out. The manual interval rule is post hoc. Repeated phrasing limits transfer.

| Detector | Lexical /38 | Paraphrase /26 | Grouping /5 | Clear interrupted /249 |
|---|---:|---:|---:|---:|
| Extended gate | 38 | 0 | 0 | 35 |
| Context | 38 | 20 | 3 | 36 |
| Logistic regression | 28 | 22 | 0 | 32 |
| Latent similarity | 18 | 22 | 0 | 37 |
| Combined | 38 | 23 | 5 | 59 |

The 132-question balanced subset is descriptive. Each held-out database contributes 22 ambiguous and 22 clear questions. Table 4 reports both denominators. The [separate generation pilot](../../eval2/camera_ready/verification/balancedPilot.cjs) selected a single paraphrase containing the word strongest in each database, with all three arms and both model sizes. The rolling quota stopped the first attempt before a scored output. The saved failure is in balanced-20b-c0a.sqlite. No limits were changed. After quota renewal the runner takes --live and resumes from the same checkpoints. This pilot cannot establish broad generalization.

The [verifier script](../../eval2/camera_ready/verification/revision.cjs) checks the archived pipeline SHA-256 and supplies the same intended metric and clarification across conditions. The nine designed cases still provide the only labeled ablation. On 35 generated pipelines per condition, full / without metric / without direction / without aliases passed 19/35/19/0 in C0a, 23/35/23/2 in C0b and 29/35/29/3 in C2. A pass is a verdict, not a correctness label.

## Reviewer 2

The primary result stays 23/81, 17/81 and 14/81 in C0a, C0b and C2. The additional Python audit matches 19/81, 12/81 and 11/81. It reads both saved fixtures without regenerating outputs. Receipt IDs must match as multisets. Ranked identities use a fixed alias list, ordered rows and a single top-level numeric value outside the identity fields. Numeric values are compared as decimals. Extra numbers, missing IDs, ties in a different order or a failed execution can all prevent agreement. This does not independently validate the reference intent, reevaluate excluded questions or substitute for blinded human adjudication.

### Simulated beginner walkthrough

I used the fictional [eight tasks and sales records](../../eval2/camera_ready/benchmark/human-study-v1.json) with their goals and answer key visible. These are illustrative AI-generated responses from a beginner perspective. There was no interactive trial, no blinded review and no measurement of speed, usefulness or satisfaction.

| Task | What I would ask or clarify | Check against fictional data |
|---|---|---|
| A1 | By best I mean the most pieces sold. | Denver sold five pens and three pads. Pen wins. |
| A2 | Which product brought in more money before discounts? | Denver pads earned 24 and pens 10. Pad wins. |
| A3 | Count a receipt only once if it has pens. | Two Boston receipts include pens, even though five pens sold. |
| A4 | I already asked for units. Add the pads. | Boston sold six pads. |
| B1 | Use money earned, not the number sold. | London files earned 36 and clips 7. File wins. |
| B2 | Which sold more pieces? | Seven London clips versus four files. Clip wins. |
| B3 | I mean individual clips even if bought together. | Seattle sold six clips across two receipts. |
| B4 | I want receipts with files, even if they include several files. | Seattle has one such receipt with eight files. |

A useful prompt for A3 and B3 asks whether to count receipts or add up individual units. For A1 and B1, plain labels such as units sold and total revenue are clearer than a bare price field. [Participant protocol](human-study.md) remains a proposal pending institutional review.

New URI writes use versioned AES-256-GCM with a separate derived key. The reader also accepts legacy CBC. No existing connections were read or rewritten in this change. Deploy compatible readers before a mixed-version write rollout. Old readers cannot open v2 records. Legacy records remain unauthenticated until replaced. [Storage implementation](../../server/src/utils/encryption.js) and [tests](../../server/src/__tests__/encryption.test.js) cover new writes, legacy reads and integrity handling. No independent security audit took place.
