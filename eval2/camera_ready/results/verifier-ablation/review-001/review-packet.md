# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-0ac04bae0844

**Question** — Which items performed best overall?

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

## case-2d6e012aa479

**Question** — Find the best-performing products.

**Intended meaning** — Rank products by total units sold, highest first.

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
      "product": "$_id",
      "totalRevenue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-54d1e64e63fb

**Question** — Which items have the highest sales?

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
      "totalSales": {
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
      "totalSales": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "item": "$_id",
      "totalSales": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-b264e0a82c21

**Question** — Which products generated the most revenue overall?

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
      "product": "$_id",
      "totalRevenue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-ddf8a15082bc

**Question** — Show the biggest sellers overall.

**Intended meaning** — Rank products by total units sold, highest first.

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

