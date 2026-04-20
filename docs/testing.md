# Testing

## Server (Vitest + supertest + mongodb-memory-server)

```
cd server
bun run test        # run once
bun run test:watch  # watch mode
```

- `tests/setup.js` seeds fake environment variables so `config/env.js`
  passes validation in isolation.
- `tests/auth.middleware.test.js` exercises `requireAuth` with a stubbed
  verifier so the middleware logic can be validated without hitting AWS.
- `tests/expense.routes.test.js` boots an in-memory MongoDB, builds the
  Express app with a stub auth middleware that seeds `req.user`, and
  mocks the cache + S3 service modules. It covers:
  - CRUD happy paths
  - Zod validation failures
  - Pagination, date filtering, category filtering, `$text` search
  - User isolation (one user cannot read, update, or delete another
    user's expenses)
  - The receipt presigned URL endpoint

## Client (Vitest + @testing-library/react)

```
cd client
bun run test        # run once
bun run test:watch  # watch mode
```

- `tests/setup.ts` loads `@testing-library/jest-dom/vitest` matchers.
- `tests/ExpenseForm.test.tsx` covers Zod-driven validation errors, the
  submit path with parsed values, and initial-value prefill.

## What is not automated

- End-to-end tests (browser driving the full stack) — manual smoke via
  the running dev server.
- Load tests and performance benchmarks.
- Infrastructure provisioning tests.

Both suites run on every push and pull request via GitHub Actions
(`.github/workflows/ci.yml`).
