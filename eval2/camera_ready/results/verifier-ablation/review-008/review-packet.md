# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-073c4028e337

**Question** — Identify the standout items.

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
      },
      "totalQuantity": {
        "$sum": {
          "$ifNull": [
            "$items.quantity",
            0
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
      "totalRevenue": 1,
      "totalQuantity": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-114885d59558

**Question** — Which items delivered the strongest results?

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

## case-8af224dd24c2

**Question** — Identify the products that led overall.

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
      },
      "totalQuantity": {
        "$sum": {
          "$ifNull": [
            "$items.quantity",
            0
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
      "totalRevenue": 1,
      "totalQuantity": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-df4d9504f883

**Question** — Show me the key products.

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
      "totalQuantity": {
        "$sum": {
          "$ifNull": [
            "$items.quantity",
            0
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "totalQuantity": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "product": "$_id",
      "totalQuantity": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-e051d543cd1c

**Question** — Show the leading items.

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
      "totalQuantity": {
        "$sum": "$items.quantity"
      }
    }
  },
  {
    "$sort": {
      "totalQuantity": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "item": "$_id",
      "totalQuantity": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

