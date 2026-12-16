# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-5e08313003fb

**Question** — Which items were most valuable?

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
      "totalValue": {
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
      "totalValue": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "item": "$_id",
      "totalValue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-b9e2358763b8

**Question** — Find the best trades overall.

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
      "tradeTotal": {
        "$toDouble": "$transactions.total"
      }
    }
  },
  {
    "$sort": {
      "tradeTotal": -1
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
      "symbol": "$transactions.symbol",
      "transaction_code": "$transactions.transaction_code",
      "amount": "$transactions.amount",
      "total": "$tradeTotal"
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-c5d75a947253

**Question** — Which assets had the highest trading performance?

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
      "totalTraded": {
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
      "totalTraded": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "symbol": "$_id",
      "totalTraded": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-c822b01780a7

**Question** — Tell me which items were most significant.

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
            {
              "$ifNull": [
                "$items.price",
                0
              ]
            },
            {
              "$ifNull": [
                "$items.quantity",
                0
              ]
            }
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

