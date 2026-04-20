# Personal Expense Tracker — Design Spec

**Date:** 2026-04-20
**Status:** Approved

## 1. Overview

Secure personal expense tracker. Users sign in via AWS Cognito (email/password + Google), perform CRUD on expenses, attach receipt images stored in S3, search via MongoDB text index, filter by date. Frontend is React 19 + Vite + TypeScript + Tailwind v4. Backend is Node.js + Express 5 in plain JavaScript (ESM). Redis caches list and item queries. Package manager is Bun. Containerized with Docker. CI via GitHub Actions.

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React 19, Vite 8, TypeScript, Tailwind v4, React Router v7, TanStack Query v5 |
| Backend | Node 20+, Express 5, Mongoose 8, ioredis, ESM JavaScript |
| Validation | Zod (both sides) |
| Auth | AWS Cognito Hosted UI + PKCE; backend verifies ID tokens via JWKS |
| Storage | AWS S3 with pre-signed PUT/GET URLs |
| Cache | Redis 7 via ioredis |
| Testing | Vitest + supertest + mongodb-memory-server |
| Package mgr | Bun |
| Container | Docker + docker-compose |
| CI | GitHub Actions |

## 3. Folder Structure

```
taka-tracky/
├── client/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx                  # router root
│   │   ├── index.css                # tailwind entry
│   │   ├── lib/{api.ts, auth.ts, queryClient.ts}
│   │   ├── hooks/{useAuth.ts, useExpenses.ts}
│   │   ├── components/{ProtectedRoute, ExpenseCard, ExpenseForm, ReceiptUpload, SearchBar, Pagination}.tsx
│   │   ├── pages/{Login, AuthCallback, Dashboard, ExpenseDetails, ExpenseEdit}.tsx
│   │   └── types/expense.ts
│   ├── tests/
│   ├── Dockerfile
│   └── .env.example
├── server/
│   ├── server.js                    # entry, listens
│   ├── src/
│   │   ├── app.js                   # express app, no listen
│   │   ├── config/{env, db, redis, aws}.js
│   │   ├── middleware/{auth, validate, errorHandler, rateLimit, logger}.js
│   │   ├── modules/
│   │   │   ├── auth/auth.routes.js
│   │   │   └── expense/{expense.model, expense.schema, expense.service, expense.controller, expense.routes}.js
│   │   ├── services/{cache.service, s3.service}.js
│   │   └── utils/{asyncHandler, ApiError}.js
│   ├── tests/{auth.middleware, expense.routes}.test.js
│   ├── Dockerfile
│   └── .env.example
├── docs/{architecture, cognito, s3, redis, testing}.md
├── .claude/{decisions, memory}.md
├── .github/workflows/ci.yml
├── docker-compose.yml
├── CLAUDE.md
└── README.md
```

## 4. Authentication Flow (Cognito Hosted UI + PKCE)

1. Client generates PKCE `code_verifier` + `code_challenge`, stores verifier in `sessionStorage`.
2. Client redirects to `https://<domain>.auth.<region>.amazoncognito.com/login?client_id=...&response_type=code&scope=openid+email+profile&redirect_uri=<origin>/auth/callback&code_challenge=...&code_challenge_method=S256`.
3. Cognito handles email/password or Google, redirects back with `?code=...`.
4. `AuthCallback` page exchanges `code` + `code_verifier` at `/oauth2/token` → receives `id_token`, `access_token`, `refresh_token`.
5. Tokens stored in `sessionStorage`. Refresh via refresh_token before expiry.
6. Every API request sends `Authorization: Bearer <id_token>`.
7. Backend middleware:
   - Fetches JWKS from `https://cognito-idp.<region>.amazonaws.com/<userPoolId>/.well-known/jwks.json` (cached via `jwks-rsa`).
   - Verifies signature (RS256), `iss`, `aud` = client id, `exp`, `token_use=id`.
   - Attaches `req.user = { sub, email }`.

## 5. Data Model (Mongoose)

```js
ExpenseSchema = {
  userId:     { type: String, required: true, index: true },  // Cognito sub
  title:      { type: String, required: true, trim: true, maxlength: 120 },
  amount:     { type: Number, required: true, min: 0 },
  category:   { type: String, required: true, trim: true, maxlength: 40 },
  date:       { type: Date,   required: true, default: Date.now },
  notes:      { type: String, maxlength: 1000 },
  receiptKey: { type: String }, // S3 object key; backend signs GET URL on read
  timestamps: true
}
// indexes
{ userId: 1, date: -1 }
text index on { title, notes, category }
```

## 6. API Endpoints

All paths prefixed `/api`. All except `/api/health` require `Authorization: Bearer`.

| Method | Path | Body / Query | Notes |
|---|---|---|---|
| GET    | /api/health           | —                                                  | liveness |
| GET    | /api/auth/me          | —                                                  | `{ sub, email }` |
| POST   | /api/expenses/receipt-url | `{ filename, contentType, size }`              | returns `{ uploadUrl, objectKey }` |
| POST   | /api/expenses         | `{ title, amount, category, date, notes?, receiptKey? }` | |
| GET    | /api/expenses         | `?q=&from=&to=&category=&page=1&limit=20&sort=-date` | text search + filter |
| GET    | /api/expenses/:id     | —                                                  | includes signed receipt GET url (5min TTL) |
| PUT    | /api/expenses/:id     | partial body                                       | |
| DELETE | /api/expenses/:id     | —                                                  | deletes S3 object too |

Response shape: `{ data }` on success, `{ error: { code, message, fields? } }` on failure.

## 7. Redis Caching

- Key `expenses:item:{userId}:{id}` — TTL 300s
- Key `expenses:list:{userId}:{hashOfQuery}` — TTL 60s; also push key into Set `expenses:list-keys:{userId}` for invalidation
- Invalidation on create/update/delete:
  - delete item key
  - SMEMBERS list-keys set, DEL each, DEL the set

## 8. S3 Receipt Upload

- Client requests presigned PUT URL with file metadata.
- Backend validates: `contentType ∈ {image/jpeg, image/png, image/webp}`, `size ≤ 5MB`.
- Object key: `receipts/{userId}/{uuid}-{safeFilename}`.
- Presigned PUT URL TTL 60s. Presigned GET URL TTL 300s served on expense read.
- Bucket: block all public access ON, SSE-S3, CORS allow PUT/GET from frontend origin.

## 9. Search & Filter

- `q` → `$text: { $search: q }` on the text index; if absent, skip.
- `from`/`to` → `date: { $gte, $lte }`.
- `category` → exact match.
- Pagination: `skip = (page-1)*limit`, `limit` clamped to [1,100].
- Sort: whitelist `date`, `amount`, `createdAt` with `-` prefix for desc.

## 10. Validation

Zod schemas per route in `expense.schema.js`. `validate(schema)` middleware parses `req.body`/`req.query`/`req.params`, throws `ApiError(400, 'VALIDATION', ..., fields)` on failure.

Frontend uses same Zod shapes (duplicated in `client/src/types`) for form validation.

## 11. Error Handling

- `ApiError(status, code, message, fields?)` thrown from services/controllers.
- `asyncHandler(fn)` wraps async route handlers, forwards errors to `next`.
- `errorHandler` middleware: maps ApiError → JSON, catches Mongoose/Zod/JWT errors, logs via pino, returns `{ error }`.

## 12. Security

- `helmet()` default config.
- `cors({ origin: ALLOWED_ORIGINS, credentials: false })`.
- `express-rate-limit`: global 100 req / 15min / IP; stricter 10 req / 15min on `/api/expenses/receipt-url`.
- Cognito ID token verification on every protected route.
- S3: private bucket, presigned URLs only, short TTL.
- No secrets in frontend bundle.

## 13. Environment Variables

**server/.env**
```
PORT=4000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/taka-tracky
REDIS_URL=redis://localhost:6379
ALLOWED_ORIGINS=http://localhost:5173
COGNITO_REGION=
COGNITO_USER_POOL_ID=
COGNITO_CLIENT_ID=
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET=
```

**client/.env**
```
VITE_API_URL=http://localhost:4000/api
VITE_COGNITO_DOMAIN=https://<prefix>.auth.<region>.amazoncognito.com
VITE_COGNITO_CLIENT_ID=
VITE_REDIRECT_URI=http://localhost:5173/auth/callback
```

Env loader (`config/env.js`) uses Zod to validate at startup; crashes fast on missing values.

## 14. Docker

- `server/Dockerfile`: `oven/bun:1-alpine`, `bun install --frozen-lockfile`, `CMD ["bun", "server.js"]`.
- `client/Dockerfile`: multi-stage. Stage 1 `oven/bun:1-alpine` runs `bun run build`. Stage 2 `nginx:alpine` copies `dist/` and serves with SPA fallback.
- `docker-compose.yml` services:
  - `mongo` (mongo:7) with volume
  - `redis` (redis:7-alpine)
  - `server` (build ./server, env_file, depends_on mongo+redis, port 4000)
  - `client` (build ./client, port 5173 via nginx)

## 15. CI (GitHub Actions)

`.github/workflows/ci.yml`:
- triggers: push, pull_request on main
- jobs:
  - `server`: setup-bun → `bun install` → `bun run test` → nothing to build
  - `client`: setup-bun → `bun install` → `bun run test` → `bun run build`
  - `docker` (optional, runs on main push): builds both Dockerfiles, no push

## 16. Testing

- **server/tests/auth.middleware.test.js** — mocks JWKS, validates happy path + expired + bad audience + missing header.
- **server/tests/expense.routes.test.js** — supertest + mongodb-memory-server + mocked auth middleware (injects `req.user`). Covers create/list/search/update/delete + user isolation (user A cannot see user B's expense).
- Redis + S3 stubbed in tests.
- Frontend tests (Vitest + React Testing Library): smoke test for `ProtectedRoute`, `ExpenseForm` validation. Minimal.

## 17. Frontend Pages

| Route | Page | Notes |
|---|---|---|
| `/login` | Login | button → redirect to Cognito Hosted UI |
| `/auth/callback` | AuthCallback | exchanges code, stores tokens, redirects to `/` |
| `/` | Dashboard | list + search + filter + pagination; protected |
| `/expenses/new` | ExpenseEdit (create mode) | protected |
| `/expenses/:id` | ExpenseDetails | protected |
| `/expenses/:id/edit` | ExpenseEdit (edit mode) | protected |

`ProtectedRoute` checks token validity; redirects to `/login` if missing/expired (after refresh attempt).

## 18. Logging

`pino` + `pino-http`. Request log: method, path, status, duration, user sub. Error logs include stack. Dev uses `pino-pretty`.

## 19. AWS Setup Guide (for user)

Documented step-by-step in `docs/cognito.md` and `docs/s3.md`. User creates:
1. Cognito User Pool + App Client (public, PKCE, no secret, OAuth code grant, scopes `openid email profile`).
2. Hosted UI domain (Cognito prefix).
3. Google OAuth client → add as federated IdP in Cognito, map attributes.
4. Callback URLs: `http://localhost:5173/auth/callback`.
5. S3 bucket, block public, SSE-S3, CORS for PUT/GET from frontend origin.
6. IAM user with `s3:{PutObject,GetObject,DeleteObject}` scoped to bucket ARN.
7. Paste values into `.env` files.

## 20. Out of Scope

- Multi-currency, budgets, analytics, reports, sharing, CSV export.
- Production deployment pipeline (CI builds only; no deploy target).
- E2E tests.
- Refresh token rotation edge cases beyond basic silent refresh.

## 21. Documentation Deliverables

- `docs/architecture.md` — system overview + sequence diagrams (text)
- `docs/cognito.md` — auth flow, setup, token validation
- `docs/s3.md` — upload strategy, bucket config, IAM policy
- `docs/redis.md` — cache keys, TTLs, invalidation
- `docs/testing.md` — how to run, what's covered
- `CLAUDE.md` — project overview, architecture decisions
- `.claude/decisions.md` — key choices + rationale
- `.claude/memory.md` — evolving notes
- `README.md` — setup + run instructions
