# Phase 27 literature review

15 December 2026 | [Manuscript](../../manuscript/main.tex)

## Research question

A schema can establish that price and quantity exist. It cannot determine which the user intends by "top." The introduction asks how often clarification prevents a silent metric choice and how often it interrupts a clear request. The example illustrates two possible rankings. It is not a scored benchmark record.

## Primary sources checked

| Evidence | Scope used in the manuscript |
| --- | --- |
| [MongoDB manual](https://www.mongodb.com/docs/manual/core/aggregation-pipeline/) | Pipelines can group documents and compute metrics. Removed the blanket claims about reshaping every document and always unwinding arrays. |
| [Spider](https://aclanthology.org/D18-1425/) and [DocSpider](https://doi.org/10.1017/nlp.2024.63) | DocSpider derives MQL from Spider reference SQL. |
| [SM3-Text-to-Query](https://proceedings.neurips.cc/paper_files/paper/2024/hash/a182a8e6ebc91728b6e6b6382c9f7b1e-Abstract-Datasets_and_Benchmarks_Track.html) and [MultiTEND](https://aclanthology.org/2025.findings-acl.1265/) | Distinguish database models from natural languages. MultiTEND covers six languages. |
| [TEND v3](https://arxiv.org/abs/2502.11201v3) | SAG derives paths and values from documents. Version 3 dates to June 2026. Removed the shared sub-36% claim because the cited benchmarks do not establish a common model, setting and metric for it. |
| [AmbiQT](https://aclanthology.org/2023.emnlp-main.436/) and [AMBROSIA](https://proceedings.neurips.cc/paper_files/paper/2024/hash/a4c942a8405cc910f0a833d28d2573cc-Abstract-Datasets_and_Benchmarks_Track.html) | Two plausible SQL queries per AmbiQT example and ambiguity despite database context in AMBROSIA. Restored the two separate authors, Irina Saparina and Mirella Lapata. |
| [DTE](https://aclanthology.org/2023.findings-acl.352/), [Eviza](https://www.tableau.com/sites/default/files/2023-01/uist4832-setlurA_0.pdf#page=6) and [Sphinteract](https://www.vldb.org/pvldb/vol18/p1145-zhao.pdf) | Distinguish localization and explanation, visual controls and model-led questions. Used Sphinteract's printed reference format for the year and corrected El Abbadi's surname. |
| [PASCAL](https://aclanthology.org/2026.emnlp-main.465/) and [CLARITY](https://aclanthology.org/2026.acl-industry.86/) | Added prior work on the cost of acquiring information before generation and incomplete replies. Neither study supplies an AMB-MQL baseline. |

This targeted comparison supports no priority claim. The draft omits tangential background on general assistants, retrieval and SQL prompting, and removes the unsupported characterization of earlier NoSQL systems as limited to basic operations. The accepted bibliography remains in the [archive](accepted-baseline.md).

## Evidence and layout

The [artifact audit](artifact-audit.md), [label reconciliation](benchmark-label-reconciliation.md) and [configuration notes](configuration.md) distinguish the 330 annotations, 318 gate scores, 100 generation queries and separate 25-query simulator comparison. C0b could ask but had no recorded replies in the 100-query run. C2 used the baseline gate without the verifier. Of 38 ambiguous queries, 25 and 7 respectively had silent assumptions. The change came from lexical cues. The baseline gate interrupted 40 of 62 clear queries. These are interaction outcomes. They do not establish better execution accuracy or user satisfaction.

The revised PDF has 11 pages with the introduction on pages 1-2, related work on page 10 and references on page 11. All 16 bibliography keys match citations in first-use order. Inspected all pages after compilation. No unresolved references, overfull boxes or missing characters appeared in the final TeX log. The same Fontconfig and algorithm.sty warnings as Phase 26 persist. Recheck length in Phase 31 after integrating the findings.
