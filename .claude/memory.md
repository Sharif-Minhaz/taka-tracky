# Project Memory

Notes that should survive across Claude sessions.

## Repository shape

- `client/` — React + Vite + TS SPA. Uses Bun.
- `server/` — Express 5 + Mongoose + Redis + AWS SDK. Plain JavaScript ESM.
  Uses Bun.
- `docs/` — human-readable docs (architecture, cognito, s3, redis, testing).
- `docs/superpowers/specs/2026-04-20-expense-tracker-design.md` — approved
  design spec.
- `docs/superpowers/plans/2026-04-20-expense-tracker.md` — implementation
  plan we executed.
- `.claude/` — this folder.
- `CLAUDE.md` — high-level project notes pointed at by Claude Code.

## External systems required

- **AWS Cognito** — user pool, app client (public, PKCE), hosted UI domain,
  Google IdP. See `docs/cognito.md` for the console walkthrough.
- **AWS S3** — private bucket with CORS for the web origin and an IAM user
  with `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` scoped to the
  bucket. See `docs/s3.md`.
- **MongoDB** — any connection the backend can reach. Local via
  `docker-compose`.
- **Redis** — same story.

## Conventions

- No default React imports anywhere. Named imports only.
- `req.user.sub` is the Cognito `sub` and the authoritative `userId`. All
  Mongo queries are scoped to it.
- Responses are either `{ data: ... }` or `{ error: { code, message,
  fields? } }`. Stick to that shape.
- Throw `ApiError` for expected HTTP-shaped errors; the error handler will
  serialise them. Do not return ad-hoc `res.status(...).json(...)` for
  error cases.
- Presigned URL TTLs live in `server/src/services/s3.service.js`. Do not
  copy the numbers elsewhere.
- Client form validation and server body validation should use the same
  rules. Update both when schemas change.

## How to run everything

```
cd server && bun install && bun run test
cd client && bun install && bun run test && bun run build
docker compose up --build   # needs env vars, see README.md
```

## Open items

- No deployment target yet (CI builds only, does not push).
- No end-to-end tests.
- No budgets/reports/analytics — explicitly out of scope per the spec.
