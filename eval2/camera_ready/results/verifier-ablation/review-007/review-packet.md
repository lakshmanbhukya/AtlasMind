# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-25e035c28e94

**Question** — Which assets had the strongest performance?

**Intended meaning** — Rank assets by total traded quantity per symbol, highest first.

**Collection scope** — transactions

**Candidate collection** — transactions

- `transactions` — account_id (number), transaction_count (number), bucket_start_date (date), bucket_end_date (date), transactions (array), transactions[].date (date), transactions[].amount (number), transactions[].transaction_code (string), transactions[].symbol (string), transactions[].price (string), transactions[].total (string)

```json
[
  {
    "$unwind": "$transactions"
  },
  {
    "$group": {
      "_id": "$transactions.symbol",
      "netPerformance": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$transactions.transaction_code",
                "sell"
              ]
            },
            {
              "$toDouble": "$transactions.total"
            },
            {
              "$multiply": [
                -1,
                {
                  "$toDouble": "$transactions.total"
                }
              ]
            }
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "netPerformance": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "symbol": "$_id",
      "netPerformance": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-a8604a74abf5

**Question** — Show the biggest performers among the traded assets.

**Intended meaning** — Rank assets by total traded quantity per symbol, highest first.

**Collection scope** — transactions

**Candidate collection** — transactions

- `transactions` — account_id (number), transaction_count (number), bucket_start_date (date), bucket_end_date (date), transactions (array), transactions[].date (date), transactions[].amount (number), transactions[].transaction_code (string), transactions[].symbol (string), transactions[].price (string), transactions[].total (string)

```json
[
  {
    "$unwind": "$transactions"
  },
  {
    "$group": {
      "_id": "$transactions.symbol",
      "totalValue": {
        "$sum": {
          "$toDouble": {
            "$ifNull": [
              "$transactions.total",
              "0"
            ]
          }
        }
      },
      "totalAmount": {
        "$sum": {
          "$ifNull": [
            "$transactions.amount",
            0
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "totalValue": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "symbol": "$_id",
      "totalValue": 1,
      "totalAmount": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

