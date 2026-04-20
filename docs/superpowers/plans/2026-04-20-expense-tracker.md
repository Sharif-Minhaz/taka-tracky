# Expense Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship full-stack personal expense tracker per spec `2026-04-20-expense-tracker-design.md`.

**Architecture:** Express 5 REST API in JS ESM w/ Cognito JWT middleware, Mongoose, Redis caching, S3 presigned uploads. React 19 + Vite + TS frontend w/ React Router v7, TanStack Query, Cognito Hosted UI PKCE flow. Docker compose for dev. GitHub Actions CI.

**Tech Stack:** Node 20, Express 5, Mongoose 8, ioredis, Zod, AWS SDK v3, jwks-rsa, pino, Vitest, supertest, mongodb-memory-server, React 19, Vite 8, React Router 7, TanStack Query 5, Tailwind v4, Bun.

---

## File Map

### Backend (`server/`)
- `server.js` — entry, listens on PORT
- `src/app.js` — express app assembly
- `src/config/env.js` — Zod-validated env loader
- `src/config/db.js` — mongoose connect helper
- `src/config/redis.js` — ioredis client singleton
- `src/config/aws.js` — S3 client + Cognito JWKS config
- `src/middleware/auth.js` — Cognito JWT verifier
- `src/middleware/validate.js` — Zod req validator factory
- `src/middleware/errorHandler.js` — central error handler
- `src/middleware/rateLimit.js` — global + strict limiters
- `src/middleware/logger.js` — pino-http
- `src/modules/auth/auth.routes.js` — `/auth/me`
- `src/modules/expense/expense.model.js` — Mongoose model + indexes
- `src/modules/expense/expense.schema.js` — Zod req schemas
- `src/modules/expense/expense.service.js` — CRUD + cache logic
- `src/modules/expense/expense.controller.js` — HTTP handlers
- `src/modules/expense/expense.routes.js` — route wiring
- `src/services/cache.service.js` — Redis wrapper
- `src/services/s3.service.js` — presigned PUT/GET, delete
- `src/utils/asyncHandler.js`
- `src/utils/ApiError.js`
- `tests/auth.middleware.test.js`
- `tests/expense.routes.test.js`
- `Dockerfile`, `.env.example`, `vitest.config.js`

### Frontend (`client/`)
- `src/main.tsx` — root
- `src/App.tsx` — router
- `src/index.css` — tailwind import
- `src/lib/api.ts` — fetch wrapper
- `src/lib/auth.ts` — PKCE + token storage
- `src/lib/queryClient.ts` — TanStack Query client
- `src/hooks/useAuth.ts`
- `src/hooks/useExpenses.ts`
- `src/components/ProtectedRoute.tsx`
- `src/components/ExpenseCard.tsx`
- `src/components/ExpenseForm.tsx`
- `src/components/ReceiptUpload.tsx`
- `src/components/SearchBar.tsx`
- `src/components/Pagination.tsx`
- `src/pages/Login.tsx`
- `src/pages/AuthCallback.tsx`
- `src/pages/Dashboard.tsx`
- `src/pages/ExpenseDetails.tsx`
- `src/pages/ExpenseEdit.tsx`
- `src/types/expense.ts`
- `tests/ExpenseForm.test.tsx`
- `Dockerfile`, `.env.example`, `vitest.config.ts`

### Infra & Docs
- `docker-compose.yml`
- `.github/workflows/ci.yml`
- `docs/{architecture,cognito,s3,redis,testing}.md`
- `CLAUDE.md`, `.claude/decisions.md`, `.claude/memory.md`, `README.md`

---

## Task 1: Cleanup + Server Deps

- [ ] Remove React boilerplate files from `client/src` (App.tsx, App.css, assets)
- [ ] Strip `client/src/index.css` to only `@import "tailwindcss";`
- [ ] Install server deps: `mongoose zod jsonwebtoken jwks-rsa @aws-sdk/client-s3 @aws-sdk/s3-request-presigner helmet cors express-rate-limit pino pino-http uuid`
- [ ] Install server dev deps: `vitest supertest mongodb-memory-server pino-pretty`
- [ ] Add `"test": "vitest run"`, `"test:watch": "vitest"` to `server/package.json`
- [ ] Write `server/vitest.config.js` with node env + test globs

Commands:
```bash
cd server && bun add mongoose zod jsonwebtoken jwks-rsa @aws-sdk/client-s3 @aws-sdk/s3-request-presigner helmet cors express-rate-limit pino pino-http uuid
cd server && bun add -d vitest supertest mongodb-memory-server pino-pretty
```

---

## Task 2: Backend Config Layer

- [ ] `src/config/env.js` — export `env` object validated via Zod. Required keys per spec §13. Missing keys throw at import time.
- [ ] `src/config/db.js` — `connectDB()` async, sets `mongoose.set('strictQuery', true)`, returns connection.
- [ ] `src/config/redis.js` — export `redis` ioredis instance lazily, reading `env.REDIS_URL`.
- [ ] `src/config/aws.js` — export `s3Client` (S3Client from AWS SDK v3), `jwksClient` (`jwks-rsa`) configured against Cognito pool.

---

## Task 3: Utilities + Middleware

- [ ] `src/utils/ApiError.js` — class extending Error w/ `status`, `code`, `fields`.
- [ ] `src/utils/asyncHandler.js` — `fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next)`.
- [ ] `src/middleware/errorHandler.js` — last-resort middleware; maps ApiError, Zod, Mongoose, JWT to JSON `{ error }`.
- [ ] `src/middleware/validate.js` — `validate({body?,query?,params?})` returns middleware; merges parsed values back into `req`.
- [ ] `src/middleware/auth.js` — pulls `Authorization: Bearer`, decodes header, fetches signing key via jwksClient, verifies ID token (iss, aud=client_id, token_use=id, exp), sets `req.user = { sub, email }`. Throws 401 ApiError on failure.
- [ ] `src/middleware/rateLimit.js` — exports `globalLimiter` (100/15m) and `strictLimiter` (10/15m).
- [ ] `src/middleware/logger.js` — exports configured `pino-http` logger.

---

## Task 4: Cache + S3 Services

- [ ] `src/services/cache.service.js` — `getJSON(key)`, `setJSON(key,val,ttl)`, `del(key)`, `trackListKey(userId,key)`, `invalidateUserLists(userId)`, `invalidateItem(userId,id)`.
- [ ] `src/services/s3.service.js` — `createPresignedPutUrl({userId,filename,contentType,size})` returns `{uploadUrl,objectKey}` w/ validation (allowlist types, size ≤5MB). `createPresignedGetUrl(key)` TTL 300. `deleteObject(key)`.

---

## Task 5: Expense Module

- [ ] `expense.model.js` — Mongoose schema per spec §5 with indexes.
- [ ] `expense.schema.js` — Zod schemas: `createExpense`, `updateExpense`, `listQuery`, `idParam`, `receiptUrlBody`.
- [ ] `expense.service.js` — functions: `list(userId, query)`, `get(userId,id)`, `create(userId,data)`, `update(userId,id,data)`, `remove(userId,id)`. Wire cache + S3 deletion on remove.
- [ ] `expense.controller.js` — thin wrappers returning `{ data }`.
- [ ] `expense.routes.js` — wires routes w/ `validate(...)`, calls controller via `asyncHandler`.

---

## Task 6: Auth Module + App Assembly

- [ ] `auth.routes.js` — `GET /me` returns `{ sub, email }` from `req.user`.
- [ ] `src/app.js` — builds express app: `helmet`, `cors`, `pino-http`, json parser, `globalLimiter`, `/api/health`, `/api/auth/*` (protected), `/api/expenses/*` (protected, strict limiter on receipt-url), `errorHandler`. Exports `app`.
- [ ] `server.js` — import app, `connectDB()`, `app.listen(env.PORT)`.

---

## Task 7: Backend Tests

- [ ] `tests/auth.middleware.test.js` — unit tests with mocked `jwks-rsa`: valid token → `req.user` set; expired → 401; wrong audience → 401; missing header → 401.
- [ ] `tests/expense.routes.test.js` — boot app w/ `mongodb-memory-server`, stub auth middleware to inject `req.user`, stub cache+s3. Cases: create, list, get, update, delete, search by q, filter by date range, user isolation.
- [ ] Run `bun run test` in server. All green.

---

## Task 8: Frontend Deps + Shell

- [ ] Install client deps: `react-router @tanstack/react-query zod`
- [ ] Install dev deps: `vitest @testing-library/react @testing-library/jest-dom jsdom`
- [ ] Add `"test": "vitest run"` to `client/package.json`
- [ ] Write `client/vitest.config.ts` with jsdom env
- [ ] Rewrite `client/src/main.tsx` — wrap App in `BrowserRouter`, `QueryClientProvider`
- [ ] Rewrite `client/src/App.tsx` — routes per spec §17
- [ ] `src/index.css` → `@import "tailwindcss";` only

---

## Task 9: Frontend Auth

- [ ] `src/lib/auth.ts` — `buildLoginUrl()`, `exchangeCode(code)`, `getIdToken()`, `refreshTokens()`, `logout()`, `isAuthenticated()`. Uses PKCE (generate verifier w/ crypto.getRandomValues, SHA-256 challenge).
- [ ] `src/lib/api.ts` — `apiFetch(path, opts)` attaches `Authorization: Bearer`, handles 401 by triggering refresh or redirect to `/login`, throws on non-2xx w/ parsed error.
- [ ] `src/lib/queryClient.ts` — exports configured `QueryClient`.
- [ ] `src/hooks/useAuth.ts` — returns `{ user, loading, loginRedirect, logout }`.
- [ ] `src/pages/Login.tsx` — button triggers `buildLoginUrl()` redirect.
- [ ] `src/pages/AuthCallback.tsx` — on mount, read `code`, call `exchangeCode`, navigate to `/`.
- [ ] `src/components/ProtectedRoute.tsx` — if `!isAuthenticated` redirect to `/login` else render `<Outlet />`.

---

## Task 10: Expense UI

- [ ] `src/types/expense.ts` — TS types + Zod shapes mirroring backend.
- [ ] `src/hooks/useExpenses.ts` — TanStack hooks: `useExpenseList(params)`, `useExpense(id)`, `useCreateExpense()`, `useUpdateExpense()`, `useDeleteExpense()`, `useUploadReceipt()`.
- [ ] `src/components/ReceiptUpload.tsx` — file input, requests presigned URL, PUTs file, calls `onUploaded(key)`.
- [ ] `src/components/ExpenseForm.tsx` — controlled form w/ Zod validation; fields title/amount/category/date/notes/receipt.
- [ ] `src/components/ExpenseCard.tsx` — compact row.
- [ ] `src/components/SearchBar.tsx` — text + date range inputs, emits query params.
- [ ] `src/components/Pagination.tsx` — prev/next + page indicator.
- [ ] `src/pages/Dashboard.tsx` — search + list + pagination + "new" button.
- [ ] `src/pages/ExpenseDetails.tsx` — shows expense + receipt image (signed GET), edit/delete buttons.
- [ ] `src/pages/ExpenseEdit.tsx` — form in create/edit mode by route.

---

## Task 11: Frontend Tests

- [ ] `tests/ExpenseForm.test.tsx` — renders, validates required fields, submit calls handler with parsed values.
- [ ] Run `bun run test` in client. Green.

---

## Task 12: Docker

- [ ] `server/Dockerfile` — oven/bun:1-alpine, copy package + lockfile, `bun install --frozen-lockfile`, copy rest, `CMD ["bun","server.js"]`, EXPOSE 4000.
- [ ] `client/Dockerfile` — multi-stage: oven/bun:1-alpine builder → `bun run build`; nginx:alpine runner w/ SPA fallback config.
- [ ] `client/nginx.conf` — SPA fallback.
- [ ] `docker-compose.yml` — mongo:7, redis:7-alpine, server (build ./server, env_file, depends_on), client (build ./client, port 5173:80).
- [ ] `server/.dockerignore`, `client/.dockerignore`.

---

## Task 13: CI

- [ ] `.github/workflows/ci.yml` — jobs `server` + `client`, each: checkout, setup-bun, install, test, (client also build). Optional `docker` job on main push.

---

## Task 14: Docs + README + Claude Memory

- [ ] `docs/architecture.md` — overview + request flow diagrams (text).
- [ ] `docs/cognito.md` — console setup steps, token validation explainer.
- [ ] `docs/s3.md` — bucket policy + IAM + CORS + upload strategy.
- [ ] `docs/redis.md` — cache keys, TTL, invalidation.
- [ ] `docs/testing.md` — commands, coverage notes.
- [ ] `README.md` — setup, env, bun commands, docker-compose up.
- [ ] `CLAUDE.md` — project overview + decisions summary.
- [ ] `.claude/decisions.md` + `.claude/memory.md`.

---

## Task 15: Smoke Verification

- [ ] Backend: `cd server && bun run test` → green.
- [ ] Frontend: `cd client && bun run test` → green.
- [ ] Frontend build: `cd client && bun run build` → succeeds.
- [ ] Server boot sanity (env placeholders): with valid mongo+redis + dummy AWS envs, `curl /api/health` → 200. (Skip if compose not runnable locally — document in README.)

---

## Out of Scope

No deploy pipeline, no E2E tests, no monitoring, no multi-currency, no CSV export, no refresh-token rotation beyond basic silent refresh.
