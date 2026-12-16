# Research backend setup

Use Node.js 24 and npm. From the repository root, install the locked dependencies and run the tests.

```sh
npm ci --prefix server
npm test --prefix server
```

## Run the API

Copy `server/.env.example` to `server/.env` for a fresh checkout. Configure `MONGODB_URI` for the metadata database, `GROQ_API_KEY` for hosted inference, and the authentication and encryption secrets described in the example. Keep local credentials out of Git.

```sh
npm run dev --prefix server
```

The default health endpoint is `http://localhost:3001/api/health`. To query a separate analytics database, establish a cookie session through the connection endpoint. See the [API contract](API.md).

## Reproduce the research

Start with the [accepted baseline](research/accepted-baseline.md) or select a study from the [research materials](../README.md#research-materials). Each study records its inputs and run conditions.
