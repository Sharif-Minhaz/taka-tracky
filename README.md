# Taka Tracky

A small but production-shaped personal expense tracker. Users sign in with
AWS Cognito (email/password or Google), create and edit expenses, attach
receipts stored in S3, and search across their history.

- **Frontend** — React 19 + Vite + TypeScript + Tailwind v4, React Router,
  TanStack Query.
- **Backend** — Node.js + Express 5 (ESM JavaScript), Mongoose, ioredis,
  AWS SDK v3, Zod validation, pino logging.
- **Infrastructure** — MongoDB, Redis, AWS Cognito (hosted UI + PKCE),
  AWS S3 (presigned uploads).
- **Tooling** — Bun, Vitest, supertest, mongodb-memory-server, Docker,
  GitHub Actions.

## Repository layout

```
taka-tracky/
├── client/                 # React app
├── server/                 # Express API
├── docs/                   # Architecture, Cognito, S3, Redis, testing docs
├── .claude/                # Project memory for Claude Code
├── .github/workflows/      # CI
├── docker-compose.yml      # Mongo + Redis + API + web
├── CLAUDE.md
└── README.md
```

See [`docs/architecture.md`](docs/architecture.md) for a request-flow
overview.

## Prerequisites

- [Bun](https://bun.sh) 1.x
- Docker (for Mongo and Redis during local development; optional if you
  already have them running)
- An AWS account with Cognito + S3 configured (see
  [`docs/cognito.md`](docs/cognito.md) and [`docs/s3.md`](docs/s3.md))

## First-time setup

1. Copy environment files and fill them in:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

2. Follow [`docs/cognito.md`](docs/cognito.md) to create the user pool,
   hosted UI domain, app client, and Google IdP. Paste the resulting values
   into both `.env` files.

3. Follow [`docs/s3.md`](docs/s3.md) to create the receipt bucket and IAM
   user. Put the access key, bucket name, and region into `server/.env`.

4. Install dependencies:

   ```bash
   cd server && bun install
   cd ../client && bun install
   ```

## Run locally (without Docker)

Start Mongo and Redis however you prefer, then:

```bash
# terminal 1
cd server
bun run dev

# terminal 2
cd client
bun run dev
```

The API listens on `http://localhost:4000` and the web app on
`http://localhost:5173`.

## Run locally (with Docker Compose)

```bash
# Export variables required for the client build and server runtime.
# Values marked with ??? must come from AWS; the rest have sensible defaults.
export COGNITO_REGION=us-east-1
export COGNITO_USER_POOL_ID=???
export COGNITO_CLIENT_ID=???
export AWS_REGION=us-east-1
export AWS_ACCESS_KEY_ID=???
export AWS_SECRET_ACCESS_KEY=???
export S3_BUCKET=???
export VITE_COGNITO_DOMAIN=https://your-prefix.auth.us-east-1.amazoncognito.com
export VITE_COGNITO_CLIENT_ID=$COGNITO_CLIENT_ID

docker compose up --build
```

This starts MongoDB, Redis, the API (port 4000), and the web app
(port 5173).

## Scripts

### Server (`server/`)

| Script              | What it does                                   |
|---------------------|------------------------------------------------|
| `bun run dev`       | Watch mode with `.env` loaded                  |
| `bun run start`     | Production run with `.env` loaded              |
| `bun run test`      | Run Vitest once                                |
| `bun run test:watch`| Watch-mode tests                               |

### Client (`client/`)

| Script              | What it does                                   |
|---------------------|------------------------------------------------|
| `bun run dev`       | Vite dev server                                |
| `bun run build`     | TypeScript + Vite production build             |
| `bun run preview`   | Serve the built client                         |
| `bun run test`      | Run Vitest once                                |
| `bun run test:watch`| Watch-mode tests                               |

## Testing

See [`docs/testing.md`](docs/testing.md).

```bash
cd server && bun run test
cd client && bun run test
```

## Continuous integration

`.github/workflows/ci.yml` runs the server and client test suites on every
push and pull request and builds Docker images for the `main` branch.

## Feature summary

- Cognito hosted UI (email/password + Google) with PKCE and JWKS-backed
  token verification
- CRUD for expenses with text search and date-range filtering
- Receipt image uploads via presigned S3 URLs (5 MB, image-only)
- Redis-backed caching with per-user, query-scoped invalidation
- Central error handling, Zod validation, structured pino logs, rate
  limiting
- Docker Compose for local Mongo/Redis/API/web
- Minimal but meaningful tests on both sides
