# Architecture

## System overview

Taka Tracky is a three-tier web application:

- **Client** — React 19 + Vite + TypeScript single-page app, served by Nginx in
  production. Calls the REST API at `/api/*`.
- **Server** — Node.js + Express 5 API written in plain JavaScript (ESM).
  Authenticates requests against AWS Cognito, persists expenses in MongoDB,
  caches reads in Redis, and brokers receipt uploads through AWS S3.
- **Infrastructure** — AWS Cognito (identity), AWS S3 (receipt storage),
  MongoDB (primary store), Redis (cache). Local development runs MongoDB and
  Redis via `docker-compose`; Cognito and S3 are always remote.

```
   ┌────────────┐      ┌────────────────┐      ┌─────────────┐
   │   Browser  │ ───► │  Express API   │ ───► │  MongoDB    │
   │  (React)   │ ◄─── │  (JWT-gated)   │ ◄─── │             │
   └─────┬──────┘      └──────┬─────────┘      └─────────────┘
         │                    │
         │                    ├───► Redis  (list/item cache)
         │                    │
         │                    └───► AWS S3 (presigned PUT/GET)
         │
         └───────── AWS Cognito Hosted UI (PKCE OAuth 2.0)
```

## Request flow — read expense

1. The browser reads the ID token from `sessionStorage` and sends
   `Authorization: Bearer <id_token>` with the request.
2. Express applies `helmet`, CORS allowlist, JSON parsing, pino-http logging,
   and the global rate limiter.
3. `requireAuth` middleware decodes the JWT header, fetches the matching
   signing key from the Cognito JWKS endpoint (cached by `jwks-rsa`), and
   verifies the signature, issuer, audience, expiry, and `token_use`.
4. The expense controller asks the service layer for the expense. The service
   checks Redis first; on a miss it queries MongoDB, presigns an S3 GET URL
   for the receipt if present, writes the result back to Redis, and returns.
5. The controller wraps the value as `{ data }` and writes JSON.

## Request flow — create expense with receipt

1. Client requests a presigned PUT URL via `POST /api/expenses/receipt-url`
   (subject to a stricter rate limit). The backend validates the content type
   and size, generates `receipts/{userId}/{uuid}-{file}`, and returns the
   presigned URL.
2. Client uploads the file directly to S3 with `PUT`.
3. Client submits the expense payload (including `receiptKey`) via
   `POST /api/expenses`. The backend persists the Mongoose document, busts
   the user's list cache, and returns the saved expense with a fresh signed
   GET URL.

## Modules

| Layer | Responsibility |
|-------|----------------|
| `src/config`        | Env validation, DB/Redis/AWS clients |
| `src/middleware`    | Auth, validation, logging, rate limiting, error handling |
| `src/modules/auth`  | `/auth/me` endpoint |
| `src/modules/expense` | Expense model, Zod schemas, service, controller, routes |
| `src/services`      | Redis cache helper, S3 presigner helper |
| `src/utils`         | `ApiError`, `asyncHandler` |
| `server.js`         | Composition root: boots DB + Redis, builds app, listens |

The client mirrors the same idea: `lib/` owns cross-cutting concerns (auth,
API fetcher, query client), `hooks/` exposes data-fetching hooks,
`components/` holds presentational building blocks, and `pages/` owns
route-level composition.

## Error handling

Business code throws `ApiError(status, code, message, fields?)`. Thrown errors
propagate through `asyncHandler` into the `errorHandler` middleware, which
maps `ApiError`, `ZodError`, Mongoose validation/cast errors, and `jsonwebtoken`
errors to JSON responses of shape `{ error: { code, message, fields? } }`.

Unhandled exceptions become a 500 `INTERNAL` response, with the stack logged
via pino.

## Testing strategy

- **Server**: Vitest + supertest + mongodb-memory-server. The auth middleware
  uses a stubbed verifier function; route tests inject a custom middleware
  that seeds `req.user` so the HTTP layer is exercised end to end without
  touching Cognito.
- **Client**: Vitest + @testing-library/react. A representative component
  (`ExpenseForm`) validates that Zod-driven validation and submission work
  as documented.

See `docs/testing.md` for commands.
