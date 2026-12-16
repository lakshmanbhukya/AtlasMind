# Historical evaluation records

The [gate trace](data/gate_eval_results.jsonl), [timing measurements](data/gate_microbench.json) and [safety trace](data/safety_eval_results.jsonl) are distinct historical runs. Keep these files for comparisons with the [later results](../eval2/results/).

The [manifest](../eval2/manifest.json), [300 end-to-end traces](../eval2/results/e2e_raw.jsonl), [primary summary](../eval2/results/summary.json), [sensitivity analysis](../eval2/results/summary_sensitivity_55.json) and [LaTeX tables](../eval2/results/tables/) now have one copy each.

The [metrics notes](METRICS_SUMMARY.md), [audit](AUDIT_AND_INTEGRITY.md) and [draft sections](PAPER_SECTIONS.md) describe earlier analyses. The 55-query figures below are a sensitivity analysis. The [accepted evidence](../docs/research/accepted-baseline.md) uses 38 annotator-labeled ambiguous queries in the 100-query run.

## 📊 Historical metrics

| Dimension | Metric | Hardened Value | Methodological Note |
|---|---|---|---|
| **Gate Accuracy** | Lexical Candidate Recall (`AMB_LEX`) | **100.0%** [100, 100] | $n=73$, definitional candidate coverage |
| | Paraphrase Recall (`AMB_PARA`) | **0.0%** [0, 0] | $n=35$, intentional lexical gate limit |
| | Precision | **48.7%** [40.7, 56.0] | $n=150$, offered top-4 candidate binding |
| | Specificity | **63.3%** [56.7, 70.0] | $n=210$, clean pass-through on clear queries |
| | Unnecessary Clarification Rate (UCR) | **36.7%** [30.0, 43.3] | $\text{FP}/(\text{TN}+\text{FP}) = 1 - \text{Specificity}$ |
| **Gate Speed** | Mean Execution Latency | **34.78 µs** | Host CPU, AMD Ryzen 5 5600H (12 cores) |
| **Safety Defense** | Adversarial Pipeline Block Rate | **100.0%** [100, 100] | $n=119$, author-written suite (0 false negatives) |
| | Benign Query Specificity | **100.0%** [100, 100] | $n=124$, valid analytical queries allowed |
| | Cryptographic Replay Defenses | **4/4 Passed** | HTTP 403, 409, 401, 422 verified |
| **End-to-End** | Silent Assumptions on Ambiguous ($n=55$) | **14.5%** [5.5, 23.6] | Reduced from 100% (C0a) and 65.5% (C0b) |
| | Statistical Significance vs C0b | **$p = 7.45 \times 10^{-9}$** | Exact two-sided McNemar test ($b=28, c=0$) |
| | Lexical Silent Assumptions (`AMB_LEX`) | **0.0%** [0, 0] | Complete elimination ($-80.0$ pp vs C0b) |
| | Intended Metric Match on `AMB_LEX` | **100.0%** [100, 100] | Disambiguated via grounded card |
| | Valid Pipeline on Clear Queries ($n=45$) | **100.0%** [100, 100] | User bypass preserves query semantics |
| | Computational Cost / Query | **1,895 tokens, 19.8s** | Comparable to un-gated baseline |

---

## 🛠️ Verification & Reproduction Commands

Run from the repository root. Aggregation overwrites summaries and tables in eval2/results, so use a disposable copy for reproduction. The manifest uses LF line endings for the test split and schema snapshot. See the [line ending notes](../docs/research/artifact-audit.md).

```powershell
# 1. Run the integrity audit (manifest hash check, no mocks/simulations, token check)
python eval2/camera_ready/verification/verifyHistorical.py

# 2. Run the server regression test suite
npm test --prefix server

# 3. Regenerate the LaTeX tables and summary.json
node eval2/runners/aggregate.js
```
