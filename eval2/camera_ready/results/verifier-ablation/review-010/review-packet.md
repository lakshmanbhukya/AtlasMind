# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-c7e0c4684ffa

**Question** — Show the leading assets.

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
      "_id": {
        "$ifNull": [
          "$transactions.symbol",
          "UNKNOWN"
        ]
      },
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
      "tradeCount": {
        "$sum": 1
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
      "asset": "$_id",
      "totalValue": 1,
      "tradeCount": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-ca39c0f5444d

**Question** — Which assets delivered the strongest results?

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
      "totalResult": {
        "$sum": {
          "$toDouble": {
            "$ifNull": [
              "$transactions.total",
              "0"
            ]
          }
        }
      }
    }
  },
  {
    "$sort": {
      "totalResult": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "symbol": "$_id",
      "totalResult": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-f2748dcc3d20

**Question** — Identify the standout transactions.

**Intended meaning** — Rank individual trades by traded quantity, highest first.

**Collection scope** — transactions

**Candidate collection** — transactions

- `transactions` — account_id (number), transaction_count (number), bucket_start_date (date), bucket_end_date (date), transactions (array), transactions[].date (date), transactions[].amount (number), transactions[].transaction_code (string), transactions[].symbol (string), transactions[].price (string), transactions[].total (string)

```json
[
  {
    "$unwind": "$transactions"
  },
  {
    "$addFields": {
      "totalValue": {
        "$toDouble": {
          "$ifNull": [
            "$transactions.total",
            "0"
          ]
        }
      },
      "priceValue": {
        "$toDouble": {
          "$ifNull": [
            "$transactions.price",
            "0"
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
      "account_id": 1,
      "date": "$transactions.date",
      "amount": "$transactions.amount",
      "transaction_code": "$transactions.transaction_code",
      "symbol": "$transactions.symbol",
      "price": "$priceValue",
      "total": "$totalValue"
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

