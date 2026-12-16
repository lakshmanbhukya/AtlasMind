# Phase 08 few-shot examples

The extension uses six author-written examples in `camera-ready-few-shot-v1`. The bank covers sales, trade buckets and movies with two examples each. Retrieval selects by dataset and validated collection scope, in file order, with a three-example cap and an empty result for an unmatched scope. C0a, C0b and C2 use the same selection on initial and final requests. The selection uses the original frozen query's scope, so a clarification cannot change it. The extension bypasses live retrieval and disables few-shot memory writes. [Versioned bank](../../eval2/camera_ready/examples/v1.json) · [Selection](../../eval2/camera_ready/examples/select.js)

## Leakage review

The offline audit checked 355 distinct ID and text pairs across the 330-query split, independent 25-query set, accepted 100-query subset, balanced 25-query sample and extension's 100 frozen queries. It rejects normalized text equality and content-token Jaccard similarity of 0.60 or higher after masking numbers and removing common words. It also compares the examples to one another. The largest observed similarity was 0.25. [Audit code](../../eval2/camera_ready/examples/audit.js) · [Recorded matches](../../eval2/camera_ready/examples/leakage-audit-v1.json)

| Example | Semantic review of overlap |
| --- | --- |
| Receipt weekday | Uses calendar weekday in UTC as the grouping key. The benchmark includes direct date filters and generic counts over time. |
| Untagged lines | Counts individual line items with an empty tags array. The benchmark filters by named tags and summarizes purchases by tag. |
| Distinct symbols | Counts distinct symbols within each bucket. The benchmark counts trades per account and filters or ranks symbols. |
| Bucket days | Computes duration from both bucket boundaries. The benchmark includes endpoint date filters and bucket event counts. |
| Coproductions | Filters films by the number of distinct production countries. The benchmark groups movie counts by country. |
| Missing poster | Counts films by field absence. The benchmark counts films by release year, country and genre. |

This was an author review of the supplied benchmark corpora. Lexical screening and targeted review cannot establish the absence of every semantic paraphrase. The later pilot questions must be checked against this bank when selected.

## Verification

All six pipelines passed read-only scope validation and returned the expected rows on synthetic MongoDB 8.0.8 data. The fixtures include missing values, a repeated country and ticker, and a duration spanning three UTC dates but only two whole 24-hour periods. The prompt test intercepted requests at the Groq SDK boundary and checked the rendered text and pipeline, the order of logged IDs, no out-of-scope examples, and no live retrieval or memory writes. A gate request that returns a clarification before generation reports zero prompt examples. [Example tests](../../server/src/__tests__/cameraReadyExamples.test.js) · [Prompt tests](../../server/src/__tests__/cameraReadyClarification.test.js)
