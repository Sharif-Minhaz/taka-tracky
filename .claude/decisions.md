# Design Decisions

A running ledger of the choices we made when building Taka Tracky and the
reasons behind them.

## Backend is plain JavaScript (ESM)

The user asked for `server/` to stay in JavaScript. The client is TypeScript
because that is the existing Vite + React setup. Keeping them split reduces
tooling surface on the server and matches the initial skeleton.

## AWS Cognito Hosted UI with PKCE

- The hosted UI already handles email/password sign-up, email verification,
  forgotten passwords, and Google OAuth redirect. Building the same UI
  ourselves would be more code with no benefit.
- PKCE eliminates the need for a client secret, which is correct for a SPA.
- Tokens are stored in `sessionStorage`. Long-lived persistence is not worth
  the XSS blast radius for a small app.

## Presigned S3 PUT URLs instead of backend multipart upload

- The backend never touches file bytes, so we save CPU, memory, and request
  time.
- We still validate content type and size before signing, so clients cannot
  upload arbitrary binaries.
- Short TTLs (60 s PUT / 300 s GET) minimise the damage from leaked URLs.

## Zod for validation on both sides

- Same vocabulary for schemas on the server and client.
- Good TypeScript inference on the client for form values.
- Error shapes from `ZodError` map cleanly to the shared
  `{ error: { code, fields } }` response.

## Redis caching with user-scoped keys and a list-key tracking set

- Every key has `{userId}` so no cross-user leakage is possible.
- The tracking set gives us a fast O(N) way to blow away every list cache
  for a user on mutation. Without it we would need to resort to pattern
  scans on every write.
- Cache misses and Redis outages degrade gracefully — the API still works,
  it just gets slower.

## Strict cache invalidation over TTL-only freshness

- Users expect their just-created expense to appear immediately; a 60 s TTL
  is not good enough UX-wise.
- Invalidation is simple because writes go through the service layer.

## TanStack Query on the client

- Handles caching, refetching, invalidation, and loading/error states.
- Matches the cache-aware backend cleanly — the client mirrors the server
  on the read side.
- Mutations invalidate the query keys so stale data is refetched.

## Vitest for both sides

- Single mental model for authoring tests.
- Fast, Vite-native, and `mongodb-memory-server` + `supertest` work out of
  the box for integration-level backend tests.

## Bun as the package manager and runtime

- Lockfiles were already in place on both `client/` and `server/`.
- One toolchain for install, build, test, and production run keeps Docker
  images simple.
