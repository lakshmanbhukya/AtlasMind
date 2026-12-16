# Independent pipeline review

Judge whether each candidate implements the stated intent and respects the question’s material filters.
Check the metric, grouping grain, sort direction, and filters. Mark uncertain cases and explain what evidence is missing.
Use only the question, intent, schema, and candidate below.

## case-3df72a32cc3a

**Question** — Identify the assets that led results.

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
          "$toDouble": "$transactions.total"
        }
      },
      "transactionCount": {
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
      "symbol": "$_id",
      "totalValue": 1,
      "transactionCount": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-43c8d30c36ac

**Question** — Show the key transactions.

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
      "priceNum": {
        "$toDouble": {
          "$ifNull": [
            "$transactions.price",
            "0"
          ]
        }
      },
      "totalNum": {
        "$toDouble": {
          "$ifNull": [
            "$transactions.total",
            "0"
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "totalNum": -1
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
      "price": "$priceNum",
      "total": "$totalNum"
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-4bd553f4ebec

**Question** — Which trades had the strongest outcome?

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
      "symbol": "$transactions.symbol",
      "transaction_code": "$transactions.transaction_code",
      "amount": "$transactions.amount",
      "price": "$transactions.price",
      "total": "$transactions.total",
      "totalValue": 1
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

## case-d6b144cd06e6

**Question** — Find the films with the strongest overall reception.

**Intended meaning** — Rank films by IMDb rating, highest first.

**Collection scope** — movies

**Candidate collection** — movies

- `movies` — title (string), year (number), runtime (number), cast (array), num_mflix_comments (number), poster (string), plot (string), fullplot (string), lastupdated (string), type (string), directors (array), rated (string), awards (object), awards.wins (number), awards.nominations (number), awards.text (string), imdb (object), imdb.rating (number), imdb.votes (number), imdb.id (number), countries (array), genres (array), metacritic (number), tomatoes (object), tomatoes.viewer (object), tomatoes.viewer.rating (number), tomatoes.viewer.numReviews (number), tomatoes.viewer.meter (number), tomatoes.critic (object), tomatoes.critic.rating (number), tomatoes.critic.numReviews (number), tomatoes.critic.meter (number), tomatoes.fresh (number), tomatoes.rotten (number), tomatoes.consensus (string), tomatoes.lastUpdated (date)

```json
[
  {
    "$match": {
      "type": "movie"
    }
  },
  {
    "$addFields": {
      "compositeScore": {
        "$avg": [
          {
            "$multiply": [
              {
                "$ifNull": [
                  "$imdb.rating",
                  null
                ]
              },
              10
            ]
          },
          {
            "$multiply": [
              {
                "$ifNull": [
                  "$tomatoes.viewer.rating",
                  null
                ]
              },
              10
            ]
          },
          {
            "$multiply": [
              {
                "$ifNull": [
                  "$tomatoes.critic.rating",
                  null
                ]
              },
              10
            ]
          },
          {
            "$ifNull": [
              "$metacritic",
              null
            ]
          }
        ]
      }
    }
  },
  {
    "$sort": {
      "compositeScore": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "title": 1,
      "year": 1,
      "compositeScore": {
        "$round": [
          "$compositeScore",
          2
        ]
      }
    }
  }
]
```

**Judgment** — Correct / Incorrect / Uncertain

**Rationale**

