# Execution exceptions and manual review

The 12 batches cover 750 keys. Of 744 generated pipeline attempts, 734 executed. Ten server errors were retained without repair or retries. MongoDB returned TypeMismatch (14) for mflix-0312 twice, BadValue (2) for supplies-0009 four times and Location16410 for supplies-0044 four times. Six keys correspond to the three unresolved 120B C2 requests on both fixtures. There were no additional missing, invalid, rejected or timed-out keys. See the batch rows for model, condition, fixture and input provenance. Five earlier generation failures remain in the original audit, separate from replay.

## Manual checks of 120B C0a

- supplies-0063 matched the ordered ranking on both fixtures. Fixture A returns backpack at Decimal128 544.60 under item and totalSales. The reference labels those fields product and metricValue.
- supplies-0004 matched purchase membership. Both A outputs contain two receipts, including the receipt ending 001.
- analytics-0205 returned 20 rows on A against ten required. A cardinality mismatch suffices even without trade indices.
- analytics-0186 matched on A but failed on B. Its first B row is asset13 with totalAmount 26 and totalValue 91, while the approved quantity ranking starts with asset2 at 50. A single fixture would miss this difference.
- analytics-0183 on A returns totalTraded 206.5 for asset0. That alias is outside the frozen set, so the comparison remains indeterminate even though the reference quantity is 59. Missing occurrence indices are likewise left indeterminate when counts agree and no other mapped row establishes a disagreement.

The two lowest-quantity reference rankings have 18 eligible one-unit entries on A and 23 on B. Their identical limited prefixes reflect tie-breaking. No policy amendments were made. Agreement here concerns the specified identities and metrics on two synthetic fixtures only. It cannot establish general query equivalence or performance on production data.
