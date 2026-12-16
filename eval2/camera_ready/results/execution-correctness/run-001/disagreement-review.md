# Why C2 recorded fewer agreements

**Six of the seven 120B losses were longer answers with matching top tens. The seventh omitted a purchase ID.** The four gains included one clear correction of a metric. The paired result remains 17/81 for C0b and 14/81 for C2, a change of −3.7 points (95% paired bootstrap interval −12.3 to +3.7, exact McNemar p = 0.5488). This difference is inconclusive. The paired evidence does not establish that clarification degraded reasoning.

This is a post hoc diagnostic of [run 001](analysis.md). It uses the original saved rows without changing queries, references, fixtures, aliases, scores or eligibility. Prefix checks compare only the first ten stored rows against the original rankings with the same tie rules. The [protocol](../protocol.md) still requires exact length and explicit identities. All counts below refer to questions per configuration across both fixtures.

## Every primary discordant pair

All IDs in this table are from sample_supplies. Gains and losses refer to frozen binary agreement. Ten pairs agreed in both conditions and 60 in neither.

| IDs | Change from C0b to C2 | Evidence |
|---|---|---|
| 0065, 0067, 0068, 0069, 0072, 0076 | Six losses after simulated gate clarification | C0b agreed. C2 used a limit of 20 and returned all 18 products on each fixture. The first ten identities, order and revenue values matched, including ascending order on 0076. The question and approved reply specified no count. Ten is the reference default. Extra rows violate that rule without demonstrating a wrong revenue calculation. |
| 0015 | Loss to indeterminate, neither asked | Both selected the expected receipts by unique fixture dates. C2 correctly bound envelopes and quantity eight to the same item with $elemMatch but projected away _id. C0b unwound items and kept _id. Repeated matching lines could duplicate receipts under that rewrite. |
| 0070 | Gain after gate clarification | C0b ranked units. The simulated reply specified revenue. C2 summed price times quantity by product. On A, pens lead by units (36) while backpack leads by revenue (544.60). This is a substantive correction relative to the approved intent. |
| 0095 | Gain after gate clarification | Both compute revenue. C0b names it totalValue, outside the accepted aliases. Reading that field as revenue after inspecting its expression reproduced the reference on both fixtures. C2 uses totalRevenue. The score change reflects naming. |
| 0008 | Gain without clarification | Both target the school tag. C0b omitted _id and returned the reference receipt dates. C2 kept _id. This reverses the projection effect seen on 0015. |
| 0098 | Gain without a C2 question | C0b asked and returned 18 products with a matching top ten. C2 answered directly with ten. This is the reverse length effect. |

Thus the length rule accounts for six losses and one gain. The two receipt projection changes cancel, and the remaining gains are the alias and metric changes. This decomposition explains the observed three-question gap without treating the diagnostics as a new accuracy estimate.

## Where the 23 C2 disagreements came from

| Count | Finding | Interpretation |
|---:|---|---|
| 17 | 11 product and six asset rankings | Both top tens match using the frozen comparator. The extra rows are real contract differences. C0b had five such cases. The same pattern appears on nine of 25 matched 20B C2 questions. |
| 3 | analytics-0184, 0208, 0218 | Returned 21 trades. First ten amounts agree, but missing trade indices prevent identifying the exact entries. Tied quantities make amount alone insufficient. |
| 1 | analytics-0205 | Ranked by monetary total instead of traded quantity and returned 20 trades. Both the metric and length differ. |
| 2 | supplies-0005, 0014 | Literal stored $date and $numberDecimal wrappers matched no receipts. The March 23 bounds are appropriate when decoded as dates. The replay passed candidate JSON literally while reference dates were decoded. This is a representation or replay issue, not evidence of wrong calendar arithmetic. |

For supplies-0009 the literal decimal expression instead produced MongoDB BadValue, counted below as indeterminate. The original runtime BSON types cannot be recovered from the saved JSON alone. No generated target collection differed from scope. The single-collection design gives little evidence about choosing among collections.

## What the 44 indeterminate C2 outcomes conceal

| Count | Diagnostic evidence | Remaining uncertainty |
|---:|---|---|
| 8 | Receipt IDs omitted. Sale timestamps match the reference multiset on each fixture and are unique within each fixture. | These timestamps are diagnostic only. Real purchases can share a timestamp. |
| 17 | Individual item names and metric values match in order on both fixtures, with multiplicity and tied alternatives respected. | Sale and line identity cannot be established from product names. For 0033 and 0035, 18 and 23 lines tie at one unit on A and B. |
| 4 | 0023, 0025, 0028, 0031 sum quantities by product instead of ranking individual lines. On 0023, pens total 36 on A but the largest line is 31. | A real aggregation difference against the approved grain. The wording can also suggest totals. |
| 2 | 0029 and 0037 group distinct products before ranking. On A, 0037 gives clips then pens where two clips lines are expected. | The request says “products”. A distinct-product interpretation is plausible despite the reference choosing occurrences. |
| 7 | Grouped price extrema or sets of names replace the requested occurrence. | A global extreme can survive grouping. Neither an occurrence match nor a wrong price follows from grouping alone. |
| 2 | 0086 and 0094 use quantity instead of revenue without clarification. | The chosen metric conflicts with the simulated intent. The wording alone leaves room for interpretation. |
| 2 | analytics-0209 and 0217 use monetary value rather than quantity, at asset and trade levels respectively. | All synthetic trades use the same unit price. Sorting by value can preserve quantity order and conceal the wrong metric. |
| 1 | mflix-0312 averages ratings without restricting type. On A a series, Title 0, ranks above the expected film Title 1. | A concrete filter error despite missing movie identity. Other review fields are sparse in the fixture. |
| 1 | supplies-0009 failed during execution. | No candidate rows exist for comparison. |

The 25 projection or visible-item cases provide partial support only. The other 19 include both real differences and unresolved interpretations. Reclassifying every indeterminate as either correct or incorrect would overstate the evidence.

## Clarification and verifier boundaries

Of the 22 ambiguous questions that moved from silent generation to a request, 19 had references. Agreement changed from nine to five on those 19. The six length losses and the two gains on 0070 and 0095 explain that change. Three unresolved analytics requests (0185, 0187, 0188) lacked an approved simulated intention and reference. They remain visible outside the 81. The [simulator](../../../clarificationProtocol.js) adds the approved interpretation and metric. A gate choice of price can therefore accompany a full revenue instruction. No human response was measured.

The [verifier](../../../../../server/src/services/interpretationComplianceVerifier.js) checks clarified field binding and sort direction. Of 24 compliant 120B cases, four agreed. The remaining 20 consist of the 17 matching prefixes and three unidentified trade rankings above. Default length and projected identities fall outside that check. These cases do not establish 20 verifier errors.

The flagged 120B case, supplies-0100, agreed on both fixtures. It computes lineRevenue first, then sums it as totalRevenue. The warning rejects that sort alias despite the underlying multiplication. This is a likely missed dependency across stages. The four flagged 20B cases (0063, 0065, 0088, 0089) also compute revenue through intermediate fields and match the top ten while returning too many rows. These are likely metric-binding false alarms with separate length failures. No individual component effect can be estimated from these comparisons.

Direct generation also succeeded. For example, 120B C0a supplies-0063 used item and totalSales with a correct revenue ranking. C0b read items.price.val against scalar Decimal128 prices on that question. C2 recovered the intended calculation but returned extra rows. Separately, 20B C0a supplies-0007 used singular item literals against plural fixture values, and 20B C0a and C2 supplies-0044 used an invalid sort key. These are distinct filter and execution failures.

## Audit trail

[Question diagnostics](review.jsonl) cover all 375 keys, including agreements and exclusions. [Grouped counts and discordances](review-summary.json) assign one leading finding per key. Secondary issues may overlap. Each record links to the source checkpoint by path, ID and pipeline hash. See [original decisions](comparisons.jsonl), [reference outputs](references.jsonl), [batch index](checkpoint.json), [fixture construction](../fixtures.cjs) and [tests](review-tests.txt).

From the parent execution-correctness directory run `node review.cjs` and `node --test review.test.cjs`. Use --write only on the review script for initial creation in a fresh copy. The classifications are specific to the inspected pipelines. A future study could specify output length in the task, retain typed candidates and explicit occurrence IDs, and vary trade prices independently. Such changes require a new protocol version.
