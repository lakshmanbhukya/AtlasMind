# AMB-MQL final draft revision record

The page numbers below refer to the revised PDF. The accompanying manuscript.diff gives the exact line-by-line edits against the previous final draft.

| Request in changes.docx | Revised PDF | Change made |
| --- | --- | --- |
| 1. Abstract | 1 | Distinguished the original baseline gate without verification from the extended gate with verification and a shared reply budget. Attributed 23/26 paraphrases to the separate exploratory detector and retained its 59/249 interruptions. Reported inconclusive strict execution agreement and labeled the extra-row analysis post hoc. |
| 2. Introduction | 1 | Added four numbered contributions covering schema-aware detection, ranking-metric selection, verification and validation, and experimental evaluation. Condensed the opening around the difference between ranking by units sold and unit price. |
| 3. Related work | 9 | Added Table 5 comparing AmbiQT, AMBROSIA, Sphinteract, DocSpider and SAG on TEND. Retained CLARITY in the discussion of incomplete replies. Explained how AMB-MQL detects missing ranking intent and checks the resulting field. Checked the comparison against the cited publications. |
| 4. Architecture | 2 | Explained schema profiling, five-document sampling, both gates, the clarification card, model generation, ranking verification and validation before execution. Corrected the Table 1 description to identify the experimental configurations and evaluation protocols. |
| 5. Experimental setup | 2–4 | Revised Table 1 and its notes to distinguish original, uniform and matched-extension protocols. Identified Groq, GPT-OSS model sizes, recorded generation parameters, example selection, software versions and the use of MongoDB 8.0.8 for example testing. Flagged incomplete historical records. |
| 6. Results and discussion | 2–8, 10 | Explained why annotation uses 330 requests, gate scoring 318, interaction scoring 100, strict execution scoring 81 and the matched model comparison 25. Verified that the 81 execution cases include 68 sales, 12 analytics and one movie request. Quantified the original trade-off of 18 fewer silent choices and 34 additional interruptions. Preserved the lexical-only gains, paraphrase misses, unresolved cases, synthetic-data limits and exploratory model-run qualifications. |
| 7. Security evaluation | 5 | Consolidated the 20-stage cap, default 1,000-row limit, token scope, single use and ten-minute lifetime, tenant isolation, duplicate approval tests and nested reads in a dedicated subsection. Reported the 135 adversarial and 124 benign cases as author-designed tests. Distinguished historical unmigrated AES-256-CBC connection records from new AES-256-GCM records. |
| 8. Limitations and future work | 9–10 | Expanded coverage of paraphrase transfer, database diversity, model settings, verifier errors, strict execution agreement, human evaluation and security testing. Identified the developer walkthrough, simulated replies and proposed participant study separately. Gave the conclusion its own section. |
| Additional author request for AI disclosure | 10 | Revised the existing disclosure immediately before the references. It identifies OpenAI Codex assistance with text and figures and assigns responsibility for the manuscript to the authors. |

## Evidence for review

The historical and matched conditions are documented in the [configuration inventory](../../../docs/research/configuration.md). The extension interaction counts appear in the [results tables](../../../eval2/camera_ready/results/analysis/tables.tex). The execution subset and outcomes come from the [question records](../../../eval2/camera_ready/results/execution-correctness/run-001/questions.jsonl) and [paired analysis](../../../eval2/camera_ready/results/execution-correctness/run-001/analysis.md). The exploratory model settings and targeted reruns are documented in the [model inventory](../../../models/README.md).

Sources checked for related work include [AmbiQT](https://aclanthology.org/2023.emnlp-main.436/), [AMBROSIA](https://ambrosia-benchmark.github.io/), [Sphinteract](https://www.vldb.org/pvldb/vol18/p1145-zhao.pdf), [DocSpider](https://doi.org/10.1017/nlp.2024.63), [SAG and TEND](https://arxiv.org/abs/2502.11201) and [CLARITY](https://aclanthology.org/2026.acl-industry.86/).

## Layout and delivery

Condensed repeated explanations, adjusted figure placement and started System Architecture on page 2 to keep the corresponding-author note on page 1. Built and visually reviewed the single-column PDF at 10 pages including references, checked citation and cross-reference keys, and verified ZIP integrity. The revision uses existing run artifacts. The previous submission package is preserved in the adjacent final directory.

## Follow-up review

- The [annotation protocol](../../../eval2/benchmark/PROCEDURE.md) identifies four missed and four extra movie requests. The [final label sheet](../../../eval2/benchmark/labeling_sheet.csv) gives 91/91 agreements on designated requests and 2/4 on extras. The eight blind relabels revisit these IDs.
- Table 4 now names the latent-space three-nearest-neighbor classifier. The [implementation](../../../eval2/camera_ready/verification/revision.py) and [saved predictions](../../../eval2/camera_ready/results/revision/gate.json) give 14 detections and 2 interruptions for analytics, 14 and 2 for movies, and 10 and 1 for supplies on the balanced reporting subsets.
- The sampling calculation gives 77.4%. The gate-only analysis covers 318 requests. The historical 26/62 count is marked unverified. The abstract and conclusion identify the two synthetic execution datasets.
- The [chat replay records](../../../models/chat-exploratory/README.md) support an owner-supplied name and a local adapter identifier. The provider and underlying model remain unverified. The discussion preserves the limits on model comparisons, author-designed security tests and simulated replies.
- Related work now explains how DocSpider and AmbiQT represent interpretations. The authors confirmed that Codex assisted with text and figures and that no other AI tool helped prepare the manuscript.
- The title page identifies T. Srilakshmi as corresponding author at tslakshmi@pvpsiddhartha.ac.in.
