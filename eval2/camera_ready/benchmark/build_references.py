"""Build or verify the reviewed Phase 05 reference manifest."""

import argparse
import json
from pathlib import Path


BENCHMARK = Path(__file__).resolve().parent
HISTORICAL = BENCHMARK.parents[1] / "benchmark"
SNAPSHOT = BENCHMARK.parents[1] / "schemas" / "schemas_snapshot.json"
DEFAULT_RANK_LIMIT = 10

# Reviewed against each query's wording. Keys are the numeric portions of supplies IDs.
PRICE_EXTREMA = {
    43: -1, 44: -1, 45: 1, 46: -1, 47: 1, 48: -1, 49: 1, 50: -1,
    51: 1, 52: -1, 53: 1, 54: -1, 55: 1, 56: -1, 57: 1,
}
BOUNDED_RANKS = {
    23: ("quantity", -1, 3), 24: ("price", 1, 4), 25: ("quantity", -1, 5),
    26: ("price", -1, 3), 27: ("price", 1, 2), 28: ("quantity", -1, 3),
    29: ("price", -1, 5), 30: ("price", 1, 3), 31: ("quantity", -1, 4),
    32: ("price", -1, 2), 33: ("quantity", 1, 6), 34: ("price", -1, 3),
    35: ("quantity", 1, 5), 36: ("price", -1, 4), 37: ("price", 1, 2),
}
FILTERS = {
    3: {"customer.age": 42},
    4: {"customer.satisfaction": 4},
    5: {"saleDate": {
        "$gte": {"$date": "2015-03-23T00:00:00.000Z"},
        "$lt": {"$date": "2015-03-24T00:00:00.000Z"},
    }},
    6: {"items.name": "printer paper"},
    7: {"items.name": {"$all": ["pens", "notepads"]}},
    8: {"items.tags": "school"},
    9: {"items": {"$elemMatch": {"name": "envelopes", "price": {"$numberDecimal": "19.95"}}}},
    10: {"couponUsed": True, "purchaseMethod": "Online"},
    11: {"customer.gender": "M", "customer.age": 42},
    12: {"items.name": {"$all": ["backpack", "binder"]}},
    14: {"items.price": {"$numberDecimal": "40.01"}},
    15: {"items": {"$elemMatch": {"name": "envelopes", "quantity": 8}}},
    16: {"storeLocation": "Denver", "customer.satisfaction": 4},
    17: {"items.tags": "travel"},
}
REVENUE_QUERIES = {"supplies-0075", "supplies-0079"}
ASSET_QUERIES = {
    "analytics-0183", "analytics-0186", "analytics-0189", "analytics-0203",
    "analytics-0206", "analytics-0209", "analytics-0216",
}
TRADE_QUERIES = {
    "analytics-0184", "analytics-0205", "analytics-0208", "analytics-0217", "analytics-0218",
}
UNSCORED = {
    "supplies-0013": ("Purchases containing an item tagged for both office supplies and writing materials",
                      "The snapshot shows office and stationary, but provides no authoritative mapping for writing materials."),
    "supplies-0071": ("Products ranked by contribution to sales", "Sales could mean revenue or units."),
    "supplies-0073": ("Products ranked by strongest sales figures", "Sales could mean revenue or units."),
    "supplies-0074": ("Products ranked by popularity, highest first", "No verified proxy for popularity."),
    "supplies-0077": ("Products ranked by sales, lowest first", "Sales could mean revenue or units."),
    "supplies-0080": ("Products ranked by popularity, lowest first", "No verified proxy for popularity."),
    "supplies-0084": ("Products ranked by importance", "No verified measure of importance."),
    "supplies-0085": ("Products ranked by impact", "No verified measure of impact."),
    "supplies-0087": ("Products ranked by success", "No verified measure of success."),
    "supplies-0090": ("Products ranked by performance", "No verified performance metric."),
    "supplies-0092": ("Products ranked by contribution", "No verified measure of contribution."),
    "supplies-0093": ("Products ranked by impact", "No verified measure of impact."),
    "supplies-0099": ("Products ranked by contribution", "No verified measure of contribution."),
    "analytics-0185": ("Transactions ranked by revenue",
                       "The stored amount is trade quantity. Revenue recognition and the treatment of buys and sells are unspecified."),
    "analytics-0187": ("Trades ranked by gains",
                       "Trade quantity and gross total cannot establish gains without a cost basis and matching rule."),
    "analytics-0188": ("Transactions ranked by trading activity",
                       "The historical count is at bucket grain. The request does not establish how to rank individual trades using a bucket count."),
    "analytics-0211": ("Transactions ranked by impact", "No verified measure of impact."),
    "analytics-0213": ("Assets ranked by contribution to trading activity",
                       "A bucket count alone does not attribute trades to assets, and volume versus count is unresolved."),
    "analytics-0219": ("Assets ranked by contribution to results", "No verified measure of results."),
}


def ranking(entity, metric, direction, limit, stages, identity, limit_source="reference_default"):
    return {
        "entity": entity, "metric": metric, "ordering": "ranked",
        "direction": "desc" if direction == -1 else "asc",
        "limit": limit, "limitSource": limit_source, "identityFields": identity,
        "pipeline": [
            *stages, {"$sort": {"metricValue": direction, **dict.fromkeys(identity, 1)}},
            {"$limit": limit},
        ],
    }


def item_rank(field, direction, limit):
    return ranking("purchased_item", f"items[].{field}", direction, limit, [
        {"$unwind": {"path": "$items", "includeArrayIndex": "itemIndex"}},
        {"$match": {f"items.{field}": {"$type": "number"}}},
        {"$project": {
            "_id": 0, "saleId": "$_id", "itemIndex": 1, "product": "$items.name",
            "metricValue": f"$items.{field}",
        }},
    ], ["saleId", "itemIndex"], limit_source="query")


def product_rank(metric, direction):
    revenue = metric == "gross_sales_revenue"
    required = {"items.name": {"$type": "string"}, "items.quantity": {"$type": "number"}}
    value = "$items.quantity"
    if revenue:
        required["items.price"] = {"$type": "number"}
        value = {"$multiply": ["$items.price", "$items.quantity"]}
    return ranking("product", metric, direction, DEFAULT_RANK_LIMIT, [
        {"$unwind": "$items"},
        {"$match": required},
        {"$group": {"_id": "$items.name", "metricValue": {"$sum": value}}},
        {"$project": {"_id": 0, "product": "$_id", "metricValue": 1}},
    ], ["product"])


def trading_rank(query_id):
    stages = [
        {"$unwind": {"path": "$transactions", "includeArrayIndex": "tradeIndex"}},
        {"$match": {"transactions.amount": {"$type": "number"}}},
    ]
    if query_id in ASSET_QUERIES:
        return ranking("asset", "total_traded_quantity", -1, DEFAULT_RANK_LIMIT, [
            *stages,
            {"$match": {"transactions.symbol": {"$type": "string"}}},
            {"$group": {"_id": "$transactions.symbol", "metricValue": {"$sum": "$transactions.amount"}}},
            {"$project": {"_id": 0, "symbol": "$_id", "metricValue": 1}},
        ], ["symbol"])
    if query_id not in TRADE_QUERIES:
        raise ValueError(f"{query_id}: missing reviewed trading grain")
    return ranking("trade_entry", "transactions[].amount", -1, DEFAULT_RANK_LIMIT, [
        *stages,
        {"$project": {
            "_id": 0, "bucketId": "$_id", "tradeIndex": 1, "symbol": "$transactions.symbol",
            "metricValue": "$transactions.amount",
        }},
    ], ["bucketId", "tradeIndex"])


def query_reference(query, hidden):
    query_id = query["id"]
    number = int(query_id.rsplit("-", 1)[1])
    if query_id in UNSCORED:
        return None, None
    if query_id in REVENUE_QUERIES:
        return product_rank("gross_sales_revenue", -1), None
    if not query["humanAmbiguous"]:
        if query["category"] == "CLR_FIELD":
            return item_rank("price", PRICE_EXTREMA[number], 1), None
        if query["category"] == "CLR_BOUND":
            return item_rank(*BOUNDED_RANKS[number]), None
        return {
            "entity": "purchase", "ordering": "unordered", "identityFields": ["_id"],
            "filters": FILTERS[number], "pipeline": [{"$match": FILTERS[number]}],
        }, None

    field = hidden["intendedMetric"]
    if query["dataset"] == "sample_supplies":
        metric = {"items[].price": "gross_sales_revenue", "items[].quantity": "units_sold"}[field]
        direction = 1 if query_id == "supplies-0076" else -1
        rank_description = "lowest first" if direction == 1 else "highest first"
        measure = "gross sales revenue (unit price × quantity)" if metric == "gross_sales_revenue" else "total units sold"
        return product_rank(metric, direction), f"Rank products by {measure}, {rank_description}."
    if query["dataset"] == "sample_analytics" and field == "transactions[].amount":
        expected = trading_rank(query_id)
        interpretation = (
            "Rank assets by total traded quantity per symbol, highest first."
            if expected["entity"] == "asset"
            else "Rank individual trades by traded quantity, highest first."
        )
        return expected, interpretation
    if query_id == "mflix-0312" and field == "imdb.rating":
        return ranking("film", "imdb.rating", -1, DEFAULT_RANK_LIMIT, [
            {"$match": {"type": "movie", "imdb.rating": {"$type": "number"}}},
            {"$project": {"_id": 0, "movieId": "$_id", "title": 1, "metricValue": "$imdb.rating"}},
        ], ["movieId"]), "Rank films by IMDb rating, highest first."
    raise ValueError(f"{query_id}: missing reviewed simulated intention")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="regenerate reference_manifest.jsonl")
    args = parser.parse_args()
    queries = [json.loads(line) for line in (BENCHMARK / "queries.jsonl").read_text(encoding="utf-8").splitlines()]
    hidden = json.loads((HISTORICAL / "hidden_intentions.json").read_text(encoding="utf-8"))
    schemas = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    rows = []
    for query in queries:
        query_id = query["id"]
        collection, = query["scope"]
        historical_intent = hidden.get(query_id)
        if historical_intent and any(historical_intent[field] != query[field] for field in ("id", "dataset", "text")):
            raise ValueError(f"{query_id}: historical intention does not match the query")
        if query["humanAmbiguous"] and not historical_intent:
            raise ValueError(f"{query_id}: missing historical intention")
        if query["goldPipeline"] != [{"$match": {}}, {"$limit": 10}]:
            raise ValueError(f"{query_id}: unexpected historical pipeline")

        expected, interpretation = query_reference(query, historical_intent)
        simulated_intent = None
        if interpretation:
            metric = historical_intent["intendedMetric"]
            fields = next(c["fields"] for c in schemas[query["dataset"]]["collections"] if c["name"] == collection)
            if metric not in {field["name"] for field in fields}:
                raise ValueError(f"{query_id}: simulated metric is absent from the archived schema")
            simulated_intent = {"intendedMetric": metric, "intendedInterpretation": interpretation}
        rows.append({
            "id": query_id, "collection": collection, "humanAmbiguous": query["humanAmbiguous"],
            "status": "reference_defined" if expected else "unscored",
            "expected": expected, "simulationIntent": simulated_intent,
            "partialTarget": UNSCORED[query_id][0] if not expected else None,
            "unscoredReason": UNSCORED[query_id][1] if not expected else None,
        })

    if len(rows) != 100 or len({row["id"] for row in rows}) != 100:
        raise ValueError("Expected 100 unique reference records")
    if {row["id"] for row in rows if row["status"] == "unscored"} != UNSCORED.keys():
        raise ValueError("Unscored IDs do not match the reviewed exclusions")
    content = "".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n" for row in rows)
    output = BENCHMARK / "reference_manifest.jsonl"
    if args.write:
        output.write_bytes(content.encode("utf-8"))
    if not output.is_file() or output.read_text(encoding="utf-8") != content:
        raise ValueError("reference_manifest.jsonl differs from the reviewed inputs. Run with --write to regenerate it.")
    print(f"Verified {len(rows)} records, {len(rows) - len(UNSCORED)} references, {len(UNSCORED)} unscored.")


if __name__ == "__main__":
    main()
