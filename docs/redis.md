# Redis Caching

Taka Tracky caches expense reads in Redis to keep list and detail endpoints
fast while MongoDB serves as the source of truth.

## What gets cached

| Entity                 | Key pattern                                 | TTL   |
|------------------------|---------------------------------------------|-------|
| Single expense         | `expenses:item:{userId}:{expenseId}`        | 300 s |
| Expense list result    | `expenses:list:{userId}:{queryHash}`        | 60 s  |
| List-key tracking set  | `expenses:list-keys:{userId}` (Redis set)   | 120 s |

`queryHash` is the first 16 hex chars of a SHA-1 of the validated query
object (sorted JSON). This keeps keys short and deterministic.

## Why user-scoped keys

Every key is prefixed with the Cognito `sub` of the caller. This guarantees
that one user's cache can never leak into another user's response, even if
the same query parameters produce the same hash.

## Invalidation

On `create`, `update`, or `delete` for a given user:

1. Delete `expenses:item:{userId}:{expenseId}` (when the operation targets a
   specific expense).
2. Read every member of `expenses:list-keys:{userId}`, delete them all, and
   delete the set itself.

This is strict invalidation — we always refetch from MongoDB on the next
read after a mutation. Stale data windows are limited to concurrent
in-flight requests, not post-mutation caching.

## Failure handling

The cache layer is a best-effort accelerator. Every Redis call is wrapped in
a guard that logs the error and returns a null/default so the request still
completes against MongoDB. A Redis outage does not take the API down.

## Local development

`docker-compose.yml` starts `redis:7-alpine` on port 6379. For manual runs,
point `REDIS_URL` to a local or remote instance.
