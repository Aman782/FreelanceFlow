# FreelanceFlow: Architecture

How FreelanceFlow is built and why. The decision log at the end records every
significant choice.

## 1. System overview

```
                  ┌──────────────────────────── Render ────────────────────────────┐
  Browser    ───► │  Static Site  (freelanceflow-web)                              │
  React SPA       │    /index.html, /assets/*   → served directly (always on)      │
                  │    /api/*                   → rewrite ──┐                      │
                  │                                         ▼                      │
                  │  Web Service  (freelanceflow-api)   Express 5 REST API         │
                  └─────────────────────────────────────────┬──────────────────────┘
                                                            │ Mongoose (TLS)
                                                            ▼
                                                   MongoDB Atlas (M0 cluster)
```

### Single origin

The browser only ever talks to one origin. In production the static site rewrites
`/api/*` to the API service; in development Vite's proxy does the same.

Why: `onrender.com` is on the Public Suffix List, so two `*.onrender.com` services
count as different *sites*. A cookie set by one and sent from the other would be a
third-party cookie, which Safari and other strict browsers block. With one origin:

- the auth cookie is first-party (`HttpOnly; Secure; SameSite=Lax`)
- no CORS configuration or `cors` package is needed
- the frontend uses relative URLs (`/api/...`) and needs no environment variables

Trade-off: the rewrite adds a proxy hop. If latency matters, a custom domain on the
static site is the next step.

## 2. Backend

### Request lifecycle

```
request
  → helmet (security headers)
  → enforceJson (415 unless the body is JSON)
  → express.json (100 kb limit) → cookieParser
  → router: /api/<resource>
      → requireAuth         (private routes: cookie → JWT → load user → req.user)
      → validate(schemas)   (zod parses params/query/body → req.valid, 400 on failure)
      → controller          (business logic + Mongoose, always filtered by owner)
  → notFound (unknown /api routes)
  → errorHandler (every error → one JSON shape)
```

Express 5 forwards errors from `async` handlers automatically, so controllers just
`throw` an `ApiError` and contain no try/catch boilerplate.

### Modules

| Folder | Responsibility | Rule |
| ------ | -------------- | ---- |
| `config/` | Load and validate env vars (`env.js`), connect MongoDB (`db.js`) | Only `server.js` reads `process.env` (through `loadConfig`) |
| `models/` | Mongoose schemas, indexes, virtuals, cross-field rules | Data shape and integrity; no HTTP |
| `validators/` | zod schemas per endpoint | Every input is parsed before a controller runs |
| `middleware/` | Auth, validation, JSON enforcement, rate limits, 404, errors | Reusable, no business logic |
| `controllers/` | One function per endpoint | Read `req.valid`, use `req.user._id` as owner |
| `routes/` | URL → middleware chain → controller | `routes/index.js` holds the full URL map |
| `utils/` | ApiError, auth cookie, passwords, dates, pagination, ownership | Small pure helpers |

`app.js` builds the app and `server.js` runs it. Config is passed into
`createApp(config)` and stored on `app.locals`, so tests can build apps with
different settings, e.g. a production-mode app or a low rate limit.

**No service layer.** Controllers call models directly. At this size a separate
service layer would only add indirection. If a piece of logic ever needs reusing
across controllers, it moves into a module of its own, as the dashboard
aggregation and `ownership.js` already have.

## 3. Data model

```
User 1───* Client 1───* Project 1───* Payment (embedded)
              │             │
              └──* FollowUp *┘ (project optional)
```

| Model | Fields | Indexes |
| ----- | ------ | ------- |
| **User** | name, email (unique, lowercase), passwordHash (`select:false`, stripped from JSON), currency | email (unique) |
| **Client** | owner, name, company, email, phone, notes | {owner, createdAt}, {owner, name} |
| **Project** | owner, client, title, description, status, budget, payments[{amount, paidOn, note}], startDate, dueDate; virtuals amountPaid, balanceDue | {owner, status, createdAt}, {owner, client}, {owner, updatedAt} |
| **FollowUp** | owner, client, project?, dueDate, note, status (pending/done), completedAt | {owner, status, dueDate}, {owner, client}, {owner, project} |

Every index starts with `owner` because every query does.

Design choices:

- **Money is stored as integers in minor units** (₹1,250.50 → `125050`). Floating
  point can't represent most decimals exactly; integers can.
- **Payments are embedded in their project.** The list is small, always shown with
  the project, and appending one is a single atomic write. Each payment still has
  its own `_id` for deletion.
- **Follow-ups are a separate collection.** They're queried by date across all
  clients and projects (dashboard, Follow-ups page) and have their own lifecycle.
- **Date-only values are stored as UTC midnight.** "6 December" stays 6 December in
  every timezone. The browser sends its local `today`, so "overdue" matches the
  user's calendar, not the server's.
- **Derived values are virtuals.** `amountPaid` and `balanceDue` are computed from
  payments, so they can never disagree with them.

Integrity rules (checked in controllers, tested in `tests/api`):

- **Cross-field checks.** Due date can't be before the start date. Total payments
  can't exceed the budget, and the budget can't be lowered below what's paid.
- **Ownership of references.** A project's client, and a follow-up's client and
  project, must belong to the same user. The project must also belong to the
  follow-up's client.
- **Delete rules.** Deleting a client that still has projects is refused with 409.
  Deleting a client or project removes its follow-ups. Changing a project's client
  moves its follow-ups too.

## 4. Authentication and security

| Concern | Implementation |
| ------- | -------------- |
| Password storage | bcrypt (bcryptjs, cost 12; 4 in tests); passwords over 72 bytes rejected rather than silently truncated |
| User enumeration | Same 401 message for unknown email and wrong password. A dummy hash compare equalises response time. |
| Session | JWT `{ sub: userId }`, HS256 pinned, lifetime from `JWT_EXPIRES_IN`, stored in cookie `ff_token` |
| Cookie flags | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production; `maxAge` = JWT lifetime |
| Session check | `requireAuth` verifies the token **and** loads the user, so deleted accounts lose access immediately |
| CSRF | `SameSite=Lax` (no cookie on cross-site POST/PATCH/DELETE) + JSON-only bodies (HTML forms can't send JSON) |
| XSS impact | Token is unreadable by JavaScript; React escapes output by default |
| Data isolation | Every query includes `owner: req.user._id`. Foreign records give 404 (existence never confirmed). `owner` is never read from the body. |
| Injection | zod turns every input into a string, number or Date before it reaches a query, so `{"$gt": ""}` style payloads are rejected. `strictQuery` drops unknown filter fields. Search text is regex-escaped and capped at 100 characters. |
| Brute force | express-rate-limit on login/register per IP; `trust proxy` set so the IP is the real client's |
| Headers | helmet on the API; X-Frame-Options, nosniff and Referrer-Policy on the static site |
| Errors | One handler; 5xx responses carry a generic message; stack traces only in server logs |
| Secrets | Env vars only, validated at startup, never logged; `.env` git-ignored; `JWT_SECRET` generated by Render |

Known trade-off: tokens can't be revoked server-side before they expire (no session
table). Logout clears the cookie; a stolen token would stay valid until expiry.
Future upgrade: a `tokenVersion` on the user, checked in `requireAuth`.

## 5. Frontend

```
main.jsx → BrowserRouter → ToastProvider → AuthProvider → App (routes)
  PublicOnlyRoute → AuthLayout → LoginPage | RegisterPage
  ProtectedRoute  → AppLayout (Sidebar, Topbar, ServerWakingBanner) → pages
```

| Concern | Approach |
| ------- | -------- |
| API access | `api/http.js`: one `request()` function (JSON, errors → `ApiError` with `fieldErrors`, 401 → log out). `api/endpoints.js` lists every endpoint. |
| Server state | `useApi(fetcher, deps)`: loading/error/data, aborts stale requests, `reload()`. No caching library needed. |
| Session state | `AuthContext`: asks `GET /auth/me` on load (the cookie is unreadable by design) |
| Forms | `useForm`: browser-side validation for instant feedback, then server errors mapped onto the same fields |
| Filters | Stored in the URL (`useQueryParams`), so back/forward, refresh and bookmarks work. Search is debounced 300 ms. |
| Free-tier sleep | GET requests retry on 502/503/504 for about a minute; a banner explains the wait. POSTs never auto-retry. |
| Styling | Tailwind CSS v4 utility classes; a small set of shared UI components in `components/ui/` |
| Responsiveness | Sidebar ≥ lg, drawer below; tables become cards below md; modals slide up on phones |
| Accessibility | Labelled inputs with `aria-invalid`/`aria-describedby`; focus-trapped dialogs that close on Escape; labelled icon buttons; status/alert roles |

## 6. Testing

| Suite | Tooling | Covers |
| ----- | ------- | ------ |
| `server/tests/unit` | `node:test` | Config validation, dates, pagination, regex escaping, every zod validator |
| `server/tests/api` | `node:test` + supertest + mongodb-memory-server | Auth flows and token attacks, CRUD, search/filter/sort/paging, payments, follow-up ranges, dashboard math, cross-user isolation, 415/400/429/headers, production cookie |
| `client/src/**/*.test.*` | Vitest + Testing Library + jsdom | Money/date utils, API client, route guards, login form, pagination, confirm dialog |
| CI | GitHub Actions | Both suites + production build on every push/PR; Render deploys only when green |

## 7. Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md). Both services are defined in `render.yaml`.

## 8. Decision log

| Date | Decision | Reason |
| ---- | -------- | ------ |
| 2026-12-06 | Static site + API with `/api` rewrite | First-party cookies in all browsers; no CORS |
| 2026-12-06 | Payments embedded in Project as a history list | Bounded, always read together, atomic update |
| 2026-12-06 | Follow-ups as their own collection | Queried by date across clients; own lifecycle |
| 2026-12-06 | One currency per account (default INR) | Totals stay meaningful; multi-currency out of scope |
| 2026-12-06 | Money as integer minor units | No floating-point rounding errors |
| 2026-12-06 | Tailwind CSS v4 | Fast, consistent SaaS UI with a tiny CSS bundle |
| 2026-12-06 | Node 24 LTS for CI and Render; code supports ≥ 22.12 (API) / 22.22 (client tooling) | Node 22 leaves LTS in April 2027; React Router 8 and jsdom need 22.22+ |
| 2026-12-06 | Config injected via `createApp(config)` / `app.locals` | Tests build apps with different settings side by side |
| 2026-12-06 | zod for validation; no express-mongo-sanitize | Typed parsing blocks operator injection; the sanitizer package conflicts with Express 5's read-only `req.query` |
| 2026-12-06 | No Mongoose `sanitizeFilter` | It also wraps our own `$lt`/`$in` operators; zod already guarantees primitive inputs |
| 2026-12-06 | Built-in `node:test`, `--watch`, `--env-file` | Removes jest, nodemon and dotenv dependencies |
| 2026-12-06 | `autoDeployTrigger: checksPass` | Render deploys only commits that passed CI |
