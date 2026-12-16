# Phase 32 reference and numerical audit

15 December 2026 · [Manuscript](../../manuscript/main.tex)

The primary counts, effect estimates and reported significance tests reproduced. The accepted results remain separate from the frozen extension. This audit used saved records and offline checks. No inference, new participant observations or new database experiments were added.

## Reproduction

Run these checks from the repository root with Python 3 and Node.js 24. The [historical verification command](accepted-baseline.md#verification) runs the [Phase 32 audit](../../eval2/camera_ready/verification/auditPhase32.py) against the [illustrated draft](../../archive/publication/illustrated-original.tex) in a temporary directory. The current manuscript has a different bibliography and table layout.

~~~powershell
python eval2/camera_ready/verification/verifyHistorical.py
node eval2/scripts/test_reaudit.js
node eval2/scripts/eval_independent_set.js
~~~

The [accepted ZIP](accepted-baseline.md) matched SHA-256 `98d31e1c76602f03780c01e4cff611781cc78bc0e62acbc071f145694b8e7992`. Each of 71 entries matched [SHA256SUMS](../../eval2/camera_ready/baseline/SHA256SUMS). Current benchmark and result files listed there also match. The earlier baseline gate trace is a separate source. The archive and historical summaries remain unchanged.

## Findings and corrections

- The [55-query summary](../../eval2/results/summary_sensitivity_55.json) contains flag totals 38, 25 and 7. The flags already depend on the annotator label. Restricting them to 55 designed ambiguities cannot measure silence under the design labels. Recounting returned pipelines without a question from [outcomes and sources](../../eval2/results/e2e_raw.jsonl) gives 55, 36 and 8. The paper now prints these fractions explicitly. The original 38-query analysis stays unchanged.
- Tables 2 and 3 identify the Wilson method. Table 3 now includes the 0/62 interval [0, 5.8]% for C0a in both interruption rows. The 26/62 extended-gate ablation has no trace. Its percentage and interval are arithmetic checks only. The [timing summary](../../eval2/results/gate_microbench.json) supports 129.07, 105.8 and 407.2 microseconds for extended mean, median and p99. The reported baseline mean of 14.61 lacks a trace. The earlier 34.78 fixture is different. See [historical provenance](artifact-audit.md).
- The current [validator](../../server/src/services/safetyGuard.js) lists 20 allowed stages. The draft said 18. The separate top-level limit is 20 stages. This implementation correction does not reinterpret historical observations.
- The [replay](../../eval2/camera_ready/results/execution-correctness/run-001/questions.jsonl) classifies five unexecuted eligible records across both sizes as indeterminate. The [sensitivity analysis](../../eval2/camera_ready/results/execution-sensitivity/run-001/transitions.csv) labels these failures. All strict success indicators agree by ID. The primary comparison still has 42 jointly indeterminate questions. Independent judgments on 243 pipelines remain pending.

## Counts and inference

Triples follow C0a, C0b, C2. The audit uses 95% Wilson intervals with z = 1.96, two-sided exact binomial McNemar tests on discordant pairs and 10,000 paired percentile draws with seed 830 for the displayed bootstrap checks. The seed specifies this recount. Historical run settings that were never recorded remain unknown. Differences below subtract C0b from C2. Tests are nominal.

| Evidence | Recalculation |
| --- | --- |
| [Labels](../../eval2/benchmark/labeling_sheet.csv) and [split](../../eval2/benchmark/test_split.jsonl) | 110 per database, 83 ambiguous and 247 clear. Agreement 93/95 (97.89%), κ 0.9568 and PABAK 0.9579. Both disagreements were outside the 91 designated pairs. Removing 12 temporal requests and scoring two scope-limited requests as clear leaves 69/249 ambiguous/clear. |
| [Baseline](../../evaluation_progress/data/gate_eval_results.jsonl) and [extended](../../eval2/results/gate_eval_results.jsonl) | TP/FP/TN/FN 38/112/137/31 and 38/35/214/31. Lexical 38/38, paraphrase 0/26, grouping 0/5. Including temporal cases yields 39/81. F1 34.7% and 53.5%. The 77 removed false positives comprise 42 bounds, 33 explicit fields and two plain requests. |
| [Historical 100](../../eval2/results/e2e_raw.jsonl) | Silent 38/25/7 of 38. All 18 changes lexical. Difference −47.4 points [−63.2, −31.6], p = 7.63 × 10⁻⁶. Design sensitivity −50.9 [−63.6, −38.2], p = 7.45 × 10⁻⁹. C2 interrupted 37 clear requests via gate and three via model. Raw checks 36/36/35 of 45. All ten audited IDs passed in each arm after rescoring. Usage and latency round as printed, including 1883.25 to 1883.3. |
| [Uniform log](../../eval2/results/fair_comparison_records.jsonl) | Final 25 rows per arm match the [balanced IDs](../../eval2/benchmark/balanced_sample.jsonl) uniquely. Excluded 18 earlier rows. Passes 21/20/20, silent 10/6/2, unnecessary 0/0/0, unresolved 0/4/3, mean turns 0/0.16/0.32. Separate independent replay prompted on 1/5 non-trigger, 0/15 clear and 3/5 absent-metric requests. |
| [Author-designed checks](../../eval2/results/safety_eval_results.jsonl) | 247 pipelines plus 12 names. Rejected 135/135 [97.2, 100]%, accepted 124/124 [97.0, 100]%. Five separate approval checks passed. |
| [Extension](phase-29-findings.md) | 375 unique outcomes. 120B silent 38/31/10 of 38, −55.3 points (22 decreases and one increase, p = 5.72 × 10⁻⁶). Interruptions 0/2/13 of 62, +17.7 points, p = 0.000977. Mean turns 0/0.09/0.41, change 0.32 [0.23, 0.42]. C2 had three unresolved cases, 24 verifier passes, one flag and 75 unchecked. |
| [Execution](execution-correctness.md) and [sensitivity](execution-sensitivity.md) | Approved 35 ambiguous and 46 clear. Strict 23/17/14, four gains and seven losses, −3.7 points [−12.3, +3.7], p = 0.5488. Post hoc prefix 23/22/31, +11.1 [+3.7, +19.8]. Alias checks added zero. Four-fixture strict 23/16/14. On the shared 25 IDs strict 120B counts were 7/6/4 versus 7/5/4 for 20B. |
| [Offline studies](phase-29-findings.md) | Window F1 for 1–5 tokens was 51.0, 52.4, 53.5, 52.9 and 53.2%. Across 20 seeds per size, coverage rose from 94.71% to 99.08% with 38 true positives throughout. Context recovered 13/19 paraphrases and 0/2 grouping cases with clear prompts 22 to 23 of 169. The nine-case pilot yielded 2/3/3/0 false acceptances and 0/0/0/2 false rejections in full, no metric, no direction and no alias order. |

## Bibliography

All 16 distinct keys occur in body citations. Checked publication records and the [scope of the related-work claims](phase-27-literature.md). Added the missing AMBROSIA pages. TEND cites the dated preprint version.

1. [MongoDB manual](https://www.mongodb.com/docs/manual/core/aggregation-pipeline/)
2. [RFC 7519, May 2015](https://www.rfc-editor.org/rfc/rfc7519)
3. [RFC 7518, May 2015](https://www.rfc-editor.org/rfc/rfc7518)
4. [NIST SP 800-38A, 2001](https://csrc.nist.gov/pubs/sp/800/38/a/final)
5. [Spider, EMNLP 2018, 3911–3921](https://aclanthology.org/D18-1425/)
6. [DocSpider, Natural Language Processing 31, 1367–1398](https://doi.org/10.1017/nlp.2024.63)
7. [SM3, NeurIPS 2024](https://proceedings.neurips.cc/paper_files/paper/2024/hash/a182a8e6ebc91728b6e6b6382c9f7b1e-Abstract-Datasets_and_Benchmarks_Track.html) · [88627–88663](https://www.proceedings.com/079017-2812.html)
8. [MultiTEND, Findings ACL 2025, 24632–24657](https://aclanthology.org/2025.findings-acl.1265/)
9. [TEND, arXiv v3, 13 June 2026](https://arxiv.org/abs/2502.11201v3)
10. [AmbiQT, EMNLP 2023, 7053–7074](https://aclanthology.org/2023.emnlp-main.436/)
11. [AMBROSIA, NeurIPS 2024](https://proceedings.neurips.cc/paper_files/paper/2024/hash/a4c942a8405cc910f0a833d28d2573cc-Abstract-Datasets_and_Benchmarks_Track.html) · [90600–90628](https://www.proceedings.com/079017-2876.html)
12. [DTE, Findings ACL 2023, 5701–5714](https://aclanthology.org/2023.findings-acl.352/)
13. [Eviza, UIST 2016, 365–377](https://www.tableau.com/sites/default/files/2023-01/uist4832-setlurA_0.pdf#page=6)
14. [Sphinteract, PVLDB 18(4), 1145–1158, 2024 as printed](https://www.vldb.org/pvldb/vol18/p1145-zhao.pdf)
15. [PASCAL, EMNLP 2026, 10655–10687](https://aclanthology.org/2026.emnlp-main.465/)
16. [CLARITY, ACL Industry 2026, 1218–1250](https://aclanthology.org/2026.acl-industry.86/)

## Build

The 10-page PDF has SHA-256 `ef0494ecb4389e71222d37dbe9828fb3727f5a7a3340ffe7960a1aa10b7d797a`. Pages 2, 3, 5, 6 and 10 were visually rechecked. Other pages rendered identically to Phase 31. No unresolved citations or TeX layout warnings appeared. The system Fontconfig warning persists. The [Phase 31 counting method](publication-requirements.md#phase-31-length-check) gives 3,532 whitespace tokens including tables and captions. Venue counting rules remain open.
