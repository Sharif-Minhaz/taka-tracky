# Taka Tracky — Claude Project Notes

Personal expense tracker, small but production-shaped.

## Stack

- **Client**: React 19 + Vite + TypeScript + Tailwind v4 + React Router 7 +
  TanStack Query. No default React imports — always use named imports.
- **Server**: Node.js + Express 5, ESM JavaScript (not TypeScript), Mongoose
  8, ioredis, AWS SDK v3, `jwks-rsa`, Zod, pino.
- **Data**: MongoDB (primary), Redis (cache).
- **Auth**: AWS Cognito Hosted UI with Authorization Code + PKCE. Backend
  verifies ID tokens against Cognito's JWKS endpoint.
- **Storage**: AWS S3 for receipts with presigned PUT/GET URLs (60 s / 300 s).
- **Tooling**: Bun as the package manager and runtime, Vitest (both sides),
  supertest + `mongodb-memory-server` on the server, `@testing-library/react`
  on the client, Docker Compose for local infra, GitHub Actions for CI.

## Architecture decisions

- **Express 5 JavaScript on the server**: user requirement. Clean modular
  layout under `server/src/modules/...`, `middleware/`, `services/`, `utils/`.
  `app.js` exports `buildApp(...)` with no `listen`; `server.js` is the
  composition root.
- **Hosted UI + PKCE instead of custom UI**: simpler, safer, and Cognito
  handles all password flows and social login redirects. Tokens live in
  `localStorage` so sessions survive tab close until expiry; PKCE
  verifier/state stay in `sessionStorage` (flow-scoped, single redirect).
- **Presigned S3 PUT URLs**: the browser uploads directly to S3. The server
  only signs and deletes objects, never streams file bytes. Content type and
  size are validated before signing.
- **Redis caching with strict invalidation**: list cache keys are tracked in
  a per-user set so mutations can wipe every stale list in one pass. Cache
  failures degrade gracefully and do not crash the request.
- **`req.validatedQuery` instead of mutating `req.query`**: Express 5 made
  `req.query` a getter, so the validator middleware stores parsed query
  objects on a side property.
- **Same Zod schemas on both sides**: backend schemas are duplicated as TS
  shapes in `client/src/types/expense.ts`. Form validation mirrors server
  validation so errors are consistent.
- **Bun for everything**: `bun install`, `bun run test`, `bun run build`,
  and the production server image runs with `bun server.js`.

## Notable files

- `server/src/middleware/auth.js` — Cognito JWT verification.
- `server/src/services/cache.service.js` — user-scoped Redis cache with
  list-key tracking set.
- `server/src/services/s3.service.js` — presigned URL helpers with type/size
  validation.
- `server/src/modules/expense/expense.service.js` — CRUD + cache orchestration.
- `client/src/lib/auth.ts` — PKCE helpers, token storage, refresh.
- `client/src/lib/api.ts` — fetch wrapper that attaches the ID token and
  handles 401s.

## Things to keep in mind

- Do not reintroduce default React imports.
- Keep `server/src/app.js` free of `app.listen`; that lives in `server.js`
  so tests can import the app cleanly.
- Presigned URL TTLs are intentionally short. Do not increase them without
  revisiting the threat model in `docs/s3.md`.
- Cache invalidation is strict — if you add new expense-shaped reads,
  invalidate them on mutation too.

## Documentation

- [`README.md`](README.md) — setup & run instructions
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/cognito.md`](docs/cognito.md)
- [`docs/s3.md`](docs/s3.md)
- [`docs/redis.md`](docs/redis.md)
- [`docs/testing.md`](docs/testing.md)
- [`.claude/decisions.md`](.claude/decisions.md)
- [`.claude/memory.md`](.claude/memory.md)
