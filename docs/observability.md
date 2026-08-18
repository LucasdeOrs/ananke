# ANANKE

# Observability

**Version:** 1.0

**Status:** Draft

---

# Purpose

This document covers the HTTP-layer observability, error-contract, and
request-hardening infrastructure added in Phase 1.7 (Production Readiness).

It implements a subset of the broader observability vision already sketched
in `System-architecture.md` § Observability (Conversation ID, Capability
Executed, AI Provider, Model Used, Prompt Version, Tool/Business Execution
Time). This phase covers only the HTTP transport layer — request
correlation, structured request logs, error-code consistency, idempotency,
and payload hardening. AI-conversation-specific observability (capability
executed, prompt version, tool vs. business execution time breakdown) is a
deliberately separate, larger future phase, not implemented here.

---

# Request Context / Correlation

Every request gets:

- **`requestId`** — always generated fresh (UUID) for that request.
- **`correlationId`** — taken from an inbound `X-Correlation-Id` request
  header when present (lets a caller tie several requests together);
  generated (UUID) otherwise.

Both are:

- Held in an `AsyncLocalStorage`-backed context (`RequestContextService`,
  `src/common/request-context.ts`), seeded by `RequestContextMiddleware`
  before any other middleware/guard/interceptor runs. This makes the context
  available to any code running within the request's async chain, without
  threading it through function signatures.
- Returned as response headers on **every** response — `X-Request-Id` and
  `X-Correlation-Id` — success or error alike. These are HTTP headers only;
  they are never added to the JSON envelope body.

**Why AsyncLocalStorage instead of a plain `req.requestId` property**: it
makes the context available to code that doesn't have direct access to the
Express request object, and its correctness (isolation between concurrent
requests) is independently testable without spinning up an HTTP server —
see `request-context.service.spec.ts`.

---

# Structured Logging

A single JSON line is logged per request, once the response has actually
finished (`res.on('finish')` — guarantees the real final status code,
whether the route succeeded or `ContractErrorFilter` wrote an error
response):

```json
{
  "requestId": "uuid",
  "correlationId": "uuid",
  "userId": "uuid",
  "method": "POST",
  "path": "/api/v1/expenses",
  "statusCode": 201,
  "durationMs": 120
}
```

Implemented as a single global interceptor (`LoggingInterceptor`,
`src/common/logging.interceptor.ts`), registered once in `AppModule` — no
service was touched to make this happen.

**Deliberately excluded from the log entry**: request body, response body.
Financial data and PII (descriptions, amounts, AI conversation content)
never appear in the standard request log. If a specific payload ever needs
debugging, that should be a one-off, deliberate log statement — not part of
the standard structured log.

---

# Error Contract

Every error response follows the same shape, already established before
this phase and unchanged by it:

```json
{
  "success": false,
  "errors": [
    { "code": "ERROR_CODE", "message": "Human readable message", "field": "optional" }
  ]
}
```

Never exposed to the client: stack traces, Prisma error internals, raw
Anthropic SDK error details. `ContractErrorFilter`'s fallback branch (any
exception that isn't a `DomainException` or `HttpException`) always returns
a fixed generic message (`INTERNAL_ERROR` / "An unexpected error occurred.")
regardless of what the underlying error actually was; the real error is only
ever logged server-side (now enriched with `requestId`/`correlationId` for
correlation with the structured request log above — still server-side only,
never in the response body).

## Error codes in use

| Code | HTTP status | Source |
|---|---|---|
| `VALIDATION_ERROR` | 400 | `ValidationPipe` (DTO validation) |
| `CATEGORY_REQUIRED` | 422 | Expense/Budget registration |
| `CATEGORY_NOT_FOUND` | 404 | Expense/Budget/Simulation |
| `EXPENSE_NOT_FOUND` | 404 | Expense update/delete |
| `BUDGET_NOT_FOUND` | 404 | Budget update |
| `BUDGET_ALREADY_EXISTS` | 409 | Budget creation |
| `FINANCIAL_PROFILE_NOT_FOUND` | 404 | Planning/Profile |
| `INVALID_AMOUNT` | 422 | Money value object |
| `INVALID_DATE` | 422 | Expense `occurredAt` |
| `INVALID_DESCRIPTION` | 422 | Expense description |
| `INVALID_PLANNING_PERIOD` | 422 | Budget month/year |
| `INVALID_CURRENCY` | 422 | Financial profile |
| `INVALID_TIMEZONE` | 422 | Financial profile |
| `UNKNOWN_CAPABILITY_ACTION` | 422 | AI tool-call outside the whitelist |
| `INVALID_CAPABILITY_PARAMETERS` | 422 | AI tool-call parameter validation |
| `AI_PROVIDER_UNAVAILABLE` | 503 | Claude provider failure (network, timeout, auth) |
| `AI_PROVIDER_REFUSAL` | 503 | Claude declines the request |
| `RATE_LIMIT_EXCEEDED` | 429 | Chat rate limiter |
| `REQUEST_TIMEOUT` | 408 | Global request timeout (new — see below) |
| `PAYLOAD_TOO_LARGE` | 413 | Request body exceeds the 1mb limit (new — see below; found and fixed during manual verification, previously fell through to a generic 500) |
| `REQUEST_ERROR` | varies | Any other `HttpException` |
| `INTERNAL_ERROR` | 500 | Any unexpected/unmapped error |

This table is generated from the actual `code:` literals in
`application/`/`domain/`/`common/` — not a design aspiration. A central
error-code enum/registry was deliberately **not** introduced in this phase:
it would require touching every throw site across already-stabilized
domain/application code, which is out of scope ("não alterar capabilities
existentes"). This table is the source of truth until that refactor (if
ever) happens.

---

# Idempotency-Key

Supported on `POST /expenses` and `POST /simulations` only.

```http
Idempotency-Key: abc123
```

Behavior:

- No header → normal behavior, no deduplication.
- Header present, key not seen before (scoped per user) → executes
  normally, caches the result.
- Header present, same key seen again for the same user → the cached result
  is replayed verbatim; the operation is **not** re-executed.

Implementation: in-memory `Map`, scoped by `(userId, key)`, TTL 24h with
lazy eviction on writes (`IdempotencyStore`, `src/common/idempotency.store.ts`).
No Redis, no database table — same precedent as `ConversationMemoryStore`
(single instance, no multi-instance deployment yet).

**Known limitations, accepted for this phase:**

- No validation that a repeated key is used with an identical request body —
  the key alone is the dedup token, trusting the client not to reuse a key
  for a genuinely different operation.
- No concurrency lock — if two requests with the same key arrive before the
  first one finishes, both may execute. Low realistic risk for a
  single-user, low-concurrency application; not addressed here.
- Lost on process restart (in-memory only).

---

# Request Payload Hardening

- **Body size limit**: `1mb` (JSON), set via `app.useBodyParser('json', false, {limit: '1mb'})` in `main.ts`.
- **Helmet**: `app.use(helmet())` in `main.ts`, default configuration — the API is JSON-only (no server-rendered HTML, no Swagger UI), so Helmet's default headers carry no known adverse effect. Verified manually.
- **Request timeout**: global default **15s**; `POST /chat` gets **100s**
  (covers the worst case of `MAX_TOOL_ITERATIONS=3 × ANTHROPIC_TIMEOUT_MS=30s
  = 90s`, plus margin). Implemented as `TimeoutInterceptor`
  (`src/common/timeout.interceptor.ts`), registered globally, excluding
  `/api/v1/chat` by path — same exclusion pattern `ResponseInterceptor`
  already uses for `/health`.

  **Caveat**: RxJS's `timeout()` operator only stops *listening* to the
  underlying operation — it does not cancel it. A timed-out write (e.g.
  `POST /expenses`) may still complete in the background after the client
  has already received a `REQUEST_TIMEOUT` error. This interacts subtly
  with Idempotency-Key: if a client retries after a timeout using the same
  key, and the original request finishes after the retry starts, there is a
  narrow window where behavior depends on which one wins the race to write
  to the store. Accepted as a documented limitation for this phase — real
  cancellation would require plumbing an `AbortController` through Prisma
  and the Anthropic SDK, which is a larger change than this phase's scope.

**Helmet and the body limit are Express-level calls on the bootstrapped app
instance in `main.ts`** — unlike middleware/interceptors registered through
Nest's module system, they are not reachable by the e2e test suites (each
of which builds its own `INestApplication` without calling `main.ts`'s
`bootstrap()`). They are verified manually against a running server, the
same treatment already given to CORS in an earlier phase. A shared
`configureApp()` bootstrap helper (used by both `main.ts` and every e2e
spec) would close this gap, but was explicitly deferred for this phase to
avoid touching the 8 existing e2e files for two low-risk additions.

---

# Proxy / Deployment Readiness

**`trust proxy` is intentionally left disabled.** There is no reverse proxy
or load balancer in front of the backend today (`docker-compose.yml` only
defines the `postgres` service). Enabling `trust proxy` without a real proxy
in front would let any client forge an `X-Forwarded-For` header and be
trusted as the "real" IP — which would defeat the chat rate limiter (IP
based) entirely, since a client could just send a different fake IP on every
request.

**When a reverse proxy (nginx, a cloud load balancer, etc.) is introduced**,
`app.set('trust proxy', <hop count or trusted IP list>)` must be configured
at that point, scoped to the actual number of trusted hops — not before.
Until then, `req.ip` correctly reflects the real client IP for direct
connections.

---

# Testing

- `request-context.service.spec.ts` — ID generation, propagation, isolation between concurrent requests.
- `logging.interceptor.spec.ts` — structured log shape, timing, behavior with/without an active request context.
- `contract-error.filter.spec.ts` — `DomainException`, validation errors, rate-limit, timeout, and unknown-error mapping; confirms no internal details leak into the response body.
- `idempotency.store.spec.ts` / `idempotency.interceptor.spec.ts` — first execution, replay on repeat, no collision across users/keys, TTL expiration.
- `timeout.interceptor.spec.ts` — default vs. chat timeout, pass-through, non-timeout errors rethrown unchanged.
- `test/observability.e2e-spec.ts` — end-to-end: request-context headers present on a normal request; validation error shape; `Idempotency-Key` dedup on `POST /expenses`; `POST /chat` contract preserved.
