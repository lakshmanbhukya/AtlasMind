# AtlasMind · AMB-MQL

Research code and evidence for **AMB-MQL: Ambiguity-Aware Natural Language to MongoDB Query Generation** (SmartCom 2027, submission 830).

## Research materials

| Material | Location |
| --- | --- |
| Camera-ready manuscript | [LaTeX source](manuscript/main.tex) |
| Accepted evidence | [Baseline guide](docs/research/accepted-baseline.md), [annotated benchmark](eval2/benchmark/), [recorded results](eval2/results/) |
| Historical evaluation | [Run notes](evaluation_progress/README.md), [reproducibility settings](eval2/reproducibility/REPRODUCIBILITY.md) |
| Camera-ready extensions | [Resumable runner](docs/research/resumable-runner.md), [study reports](docs/research/), [evaluation code and results](eval2/camera_ready/) |
| Exploratory model comparisons | [Models and run conditions](models/README.md) |
| Publication and submission | [Manuscript PDF](output/submission/corrected/830-SmartCom%202027.pdf), [historical manuscript sources](archive/README.md) |
| Research backend | [Server source](server/src/), [setup](docs/SETUP.md), [API](docs/API.md) |

The benchmark contains 330 annotated queries across three databases. The accepted evaluations scored 318 queries for gate performance, ran 100 queries end to end, and used a separate 25-query comparison with a uniform clarification protocol. The exploratory multi-model runs cover 25 distinct queries per complete run across three configurations.

## Reproduction

For the historical audits, follow the [baseline verification instructions](docs/research/accepted-baseline.md#verification). The [research tooling guide](docs/research/tooling.md) identifies runner entry points, recorded outputs and commands for individual studies. Run the regeneration commands below in a disposable copy to preserve the recorded summaries and tables.

1. **Verify Inter-Annotator Agreement & Ground Truth Validation:**
   ```bash
   node eval2/benchmark/kappa.js
   node eval2/benchmark/kappa.js --validate
   ```
2. **Recompute Aggregated Metrics & Statistics:**
   ```bash
   node eval2/runners/aggregate.js
   ```
3. **Generate tables and macros for the archived manuscript only:**
   ```bash
   node archive/latex/scripts/generate_latex_data.js
   ```
4. **Run Unit & Safety Test Suite:**
   ```bash
   npm test --prefix server
   ```
5. **Offline targeted rerun token estimation:**
   ```bash
   node -e "require('./eval2/runners/run_targeted_reeval').runTargetedRerun({confirm:false,skipLiveCheck:true})"
   ```

## Author

Lakshman Bhukya
