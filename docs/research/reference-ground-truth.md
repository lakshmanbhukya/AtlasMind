# Phase 05 reference ground truth

The [reference manifest](../../eval2/camera_ready/benchmark/reference_manifest.jsonl) covers all 100 [frozen queries](../../eval2/camera_ready/benchmark/queries.jsonl). It defines 81 executable reference pipelines and lists a partial target and a concrete exclusion reason for each of the other 19. The frozen ambiguity labels continue to apply to all 100 queries. The exclusions apply to semantic correctness. Fifteen clear ranking requests with no verified metric or proxy, one clear filter with unresolved tag vocabulary, and three ambiguous analytics requests lack a single supported reference.

| Phase 04 label | Reference defined | Unscored for semantic correctness |
| --- | ---: | ---: |
| Ambiguous | 35 | 3 |
| Clear | 46 | 16 |
| Total | 81 | 19 |

## Historical evidence

Every historical `goldPipeline` is the same two-stage match-all and limit-ten placeholder. The historical clear-query checker uses string criteria for 15 queries and falls back to pipeline length for the other 47 clear queries. Neither establishes result equivalence. The [reference builder](../../eval2/camera_ready/benchmark/build_references.py) derives new references from the frozen query text, archive schema and reviewed simulated intentions. The manifest's `expected.pipeline` uses MongoDB Extended JSON. The existing runners and accepted results use their original inputs. [Historical subset](../../eval2/benchmark/e2e_subset.jsonl) · [Historical checker](../../eval2/runners/referencePipelines.js) · [Schema snapshot](../../eval2/schemas/schemas_snapshot.json)

The [historical intentions](../../eval2/benchmark/hidden_intentions.json) were generated from the 55 design-ambiguous queries. Seventeen of those IDs have a clear human label. Their historical intentions do not control simulation or supply correctness targets. Two of those clear requests explicitly specify revenue and have a text-grounded reference. For the 35 supported ambiguous queries, the metric in the manifest follows the historical simulated intention where it fits the request. The quantities in `supplies-0064` and `supplies-0066` and the IMDb rating in `mflix-0312` take precedence over their different historical `goldCandidate` values. The reference for `supplies-0076` ranks the worst performers first. The three unscored ambiguous queries have historical intentions that do not resolve revenue, gains or the relationship between bucket-level counts and individual trades. They have no approved simulator answer in the manifest. Phase 07 should account for them explicitly when checking the protocol.

## Reference conventions

- Clear item-price and quantity requests rank purchased item entries. Singular requests select one entry. Explicit top-*k* requests use the stated limit and metric direction. Product-level revenue and unit-sales requests group by item name and compute either the sum of unit price times quantity or the sum of quantity.
- Analytics references group asset requests by symbol and sum trade quantity. Requests about individual trades rank embedded trade entries by quantity. The film reference uses numeric IMDb rating and restricts results to movies.
- Ranked references use stable identities to break ties for reproducibility. The identities are reference conventions. Preserve rank by metric, and account for ties when reviewing equivalent results. The manifest marks a ten-row reference default when a ranking has no explicit count. Align any scoring of that default with the protocol before running models.
- Filters return purchase documents in any order. Date matching uses the stated UTC day with an inclusive start and exclusive end. Name-and-price and name-and-quantity predicates bind to the same item. Requests for two named products require both within the purchase. `supplies-0013` remains unscored pending a verified mapping for the writing-materials tag.

## Verification and remaining evidence

From the repository root, run the following commands. The second command takes a connection string for a disposable local MongoDB instance and inserts synthetic documents into a fresh database.

```powershell
python eval2/camera_ready/benchmark/build_references.py
mongosh '<disposable-local-mongodb-uri>' --quiet --file eval2/camera_ready/benchmark/verify_references.mongo.js
```

All 81 pipelines executed on synthetic fixtures in MongoDB 8.0.8. The checks covered date boundaries, same-item predicates, conjunctions, rankings, aggregation grain and the film filter. All 71 accepted archive files still match the checkout. The manifest's canonical UTF-8/LF SHA-256 is `1cac6ada32aaaa62077b06db011f0e73914930ef06e3860decdc59adee96bd3b`.

The archived schema contains samples. No fixed copy of the three historical databases or saved result-row pairs was available in the Phase 02 archive or the evaluation checkout. Historical execution equivalence and independent human review remain unverified. Phase 06 can use the manifest's structured expectations and exclusion reasons when replacing the fallback, and should report execution-based correctness only when candidate and reference outputs are compared on the same fixed data.
