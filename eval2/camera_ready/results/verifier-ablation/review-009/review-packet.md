# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-400c931366c0

**Question** — Which products had the strongest outcome?

**Intended meaning** — Rank products by gross sales revenue (unit price × quantity), highest first.

**Collection scope** — sales

**Candidate collection** — sales

- `sales` — saleDate (date), items (array), items[].name (string), items[].tags (array), items[].price (decimal), items[].quantity (number), storeLocation (string), customer (object), customer.gender (string), customer.age (number), customer.email (string), customer.satisfaction (number), couponUsed (boolean), purchaseMethod (string)

```json
[
  {
    "$unwind": "$items"
  },
  {
    "$addFields": {
      "lineRevenue": {
        "$multiply": [
          "$items.price",
          "$items.quantity"
        ]
      }
    }
  },
  {
    "$group": {
      "_id": "$items.name",
      "totalRevenue": {
        "$sum": "$lineRevenue"
      }
    }
  },
  {
    "$sort": {
      "totalRevenue": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "product": "$_id",
      "totalRevenue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-8f14b61eb709

**Question** — Show the items that stood out in terms of results.

**Intended meaning** — Rank products by gross sales revenue (unit price × quantity), highest first.

**Collection scope** — sales

**Candidate collection** — sales

- `sales` — saleDate (date), items (array), items[].name (string), items[].tags (array), items[].price (decimal), items[].quantity (number), storeLocation (string), customer (object), customer.gender (string), customer.age (number), customer.email (string), customer.satisfaction (number), couponUsed (boolean), purchaseMethod (string)

```json
[
  {
    "$unwind": "$items"
  },
  {
    "$group": {
      "_id": "$items.name",
      "totalRevenue": {
        "$sum": {
          "$multiply": [
            "$items.price",
            "$items.quantity"
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "totalRevenue": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "item": "$_id",
      "totalRevenue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-9ecda2800132

**Question** — Which transactions did particularly well overall?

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
      "totalNumber": {
        "$toDouble": {
          "$ifNull": [
            "$transactions.total",
            "0"
          ]
        }
      },
      "priceNumber": {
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
    "$match": {
      "totalNumber": {
        "$gt": 0
      }
    }
  },
  {
    "$sort": {
      "totalNumber": -1
    }
  },
  {
    "$limit": 20
  },
  {
    "$project": {
      "_id": 0,
      "account_id": 1,
      "date": "$transactions.date",
      "symbol": "$transactions.symbol",
      "transaction_code": "$transactions.transaction_code",
      "amount": "$transactions.amount",
      "price": "$transactions.price",
      "priceNumber": 1,
      "total": "$transactions.total",
      "totalNumber": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-a26f4dfd5e55

**Question** — Which assets made the greatest impact?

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
      "impact": {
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
      "impact": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "symbol": "$_id",
      "totalImpact": {
        "$round": [
          "$impact",
          2
        ]
      }
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

