# Research backend setup

Use Node.js 24.x and npm, matching the server package, CI and Docker runtime. From the repository root, install the locked dependencies and run the tests.

```sh
npm ci --prefix server
npm test --prefix server
```

Build the production image with Docker running. The build installs locked production dependencies and includes the application source and package metadata. Local environment files and development dependencies are excluded from the image.

```sh
docker build -t atlasmind-server:local server
```

## Run the API

Copy `server/.env.example` to `server/.env` for a fresh checkout. Configure `MONGODB_URI` for the metadata database, `GROQ_API_KEY` for hosted inference, and the authentication and encryption secrets described in the example. Keep local credentials out of Git.

```sh
npm run dev --prefix server
```

The default health endpoint is `http://localhost:3001/api/health`. To query a separate analytics database, establish a cookie session through the connection endpoint. See the [API contract](API.md).

## Reproduce the research

Start with the [research tooling guide](research/tooling.md) for runnable entry points, dependencies and recorded outputs. The [accepted baseline](research/accepted-baseline.md) documents historical verification. New camera-ready experiments follow the [resumable runner](research/resumable-runner.md). Each study records its inputs and run conditions.
