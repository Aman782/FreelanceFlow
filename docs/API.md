# FreelanceFlow REST API

Base path: `/api`. All request and response bodies are JSON.

## Conventions

**Authentication.** `POST /auth/register` and `POST /auth/login` set an HTTP-only
cookie (`ff_token`). Browsers send it automatically; with curl, use a cookie jar
(`-c cookies.txt -b cookies.txt`). Every route except `/health`, `/auth/register`,
`/auth/login` and `/auth/logout` requires it.

**Success responses**

```json
{ "data": { … } }                                   // single record
{ "data": [ … ], "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }  // lists
```

`204 No Content` for deletes and logout.

**Error responses**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the highlighted fields",
    "details": [{ "field": "email", "message": "Enter a valid email address" }]
  }
}
```

| Status | `code` examples | Meaning |
| ------ | --------------- | ------- |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_ID` | Bad input; `details` lists fields |
| 401 | `UNAUTHORIZED`, `INVALID_CREDENTIALS` | Not logged in / wrong password |
| 404 | `NOT_FOUND` | Doesn't exist **or belongs to another user** |
| 409 | `EMAIL_TAKEN`, `CLIENT_HAS_PROJECTS` | Conflicts with existing data |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 kb |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Body wasn't JSON |
| 429 | `RATE_LIMITED` | Too many login/register attempts |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are only logged) |

**Data formats**

- **Ids**: 24-character hex strings.
- **Money**: integers in **minor units** (paise/cents): ₹1,250.50 = `125050`.
- **Date-only fields** (`dueDate`, `startDate`, `paidOn`): send `"YYYY-MM-DD"`;
  returned as UTC midnight (`"2026-12-06T00:00:00.000Z"`). Send `null` or `""` to clear an optional date.
- **Lists**: `page` (default 1), `limit` (default 10, max 100). Unknown body fields are ignored.

---

## Health

### `GET /health` (public)

```json
{ "data": { "status": "ok", "database": "connected", "uptimeSeconds": 42, "timestamp": "2026-12-06T10:00:00.000Z" } }
```

Returns `503` with `"status": "degraded"` when the database is unreachable.

## Auth

### `POST /auth/register`

```json
{ "name": "Asha Rao", "email": "asha@example.com", "password": "password123", "currency": "INR" }
```

`currency` is optional (`INR` default; also `USD EUR GBP AUD CAD SGD AED`). Password: 8+ characters.
→ `201` with the user, and sets the session cookie. `409 EMAIL_TAKEN` if the email exists.

```json
{ "data": { "id": "675…", "name": "Asha Rao", "email": "asha@example.com", "currency": "INR", "createdAt": "…", "updatedAt": "…" } }
```

### `POST /auth/login`

`{ "email": "…", "password": "…" }` → `200` with the user + cookie, or `401 INVALID_CREDENTIALS`.
Rate limited per IP (default 20 per 15 minutes; also applies to register).

### `POST /auth/logout`

→ `204`, clears the cookie. Safe to call when already logged out.

### `GET /auth/me`

→ `200` with the current user, or `401`.

## Dashboard

### `GET /dashboard/summary?today=YYYY-MM-DD`

`today` is the user's local date (defaults to the server's UTC date).

```json
{
  "data": {
    "clientCount": 12,
    "projectCount": 20,
    "activeProjectCount": 6,
    "projectsByStatus": { "lead": 3, "active": 6, "on_hold": 2, "completed": 8, "cancelled": 1 },
    "totalBudget": 125000000,
    "totalReceived": 80000000,
    "pendingPayments": 45000000,
    "followUps": { "overdueCount": 1, "dueThisWeekCount": 4, "agenda": [ /* follow-ups, soonest first, max 6 */ ] },
    "recentProjects": [ /* up to 5 active/on-hold projects, most recently updated */ ]
  }
}
```

Money totals include only **active, on-hold and completed** projects.

## Clients

| Method | Path | Body / query | Result |
| ------ | ---- | ------------ | ------ |
| GET | `/clients` | `search`, `page`, `limit`, `sort` = `-createdAt` (default) \| `createdAt` \| `name` \| `-name` | `200` list |
| POST | `/clients` | `name`*, `company`, `email`, `phone`, `notes` | `201` client |
| GET | `/clients/:id` | | `200` client |
| PATCH | `/clients/:id` | any client fields (at least one) | `200` client |
| DELETE | `/clients/:id` | | `204`, or `409 CLIENT_HAS_PROJECTS` |

`search` matches name, company and email (case-insensitive, partial). Deleting a
client also deletes its follow-ups.

```json
{ "id": "675…", "name": "Ravi Kumar", "company": "Kumar Textiles", "email": "ravi@kumar.test",
  "phone": "+91 98765 43210", "notes": "", "projectCount": 2, "createdAt": "…", "updatedAt": "…" }
```

## Projects

| Method | Path | Body / query | Result |
| ------ | ---- | ------------ | ------ |
| GET | `/projects` | `status`, `client`, `search` (title), `page`, `limit`, `sort` = `-createdAt` \| `createdAt` \| `title` \| `-title` \| `dueDate` \| `-dueDate` \| `budget` \| `-budget` | `200` list |
| POST | `/projects` | `client`*, `title`*, `description`, `status`, `budget`, `startDate`, `dueDate` | `201` project |
| GET | `/projects/:id` | | `200` project |
| PATCH | `/projects/:id` | any project fields (at least one) | `200` project |
| DELETE | `/projects/:id` | | `204` (also deletes its follow-ups) |
| POST | `/projects/:id/payments` | `amount`* (> 0), `paidOn` (default today), `note` | `201` updated project |
| DELETE | `/projects/:id/payments/:paymentId` | | `200` updated project |

`status`: `lead` (default) \| `active` \| `on_hold` \| `completed` \| `cancelled`.

Rules (`400` with the field named):

- `client` must be one of your clients.
- `dueDate` ≥ `startDate`.
- Payments can't exceed the remaining balance.
- `budget` can't be set below the amount already paid.

Changing a project's client moves its follow-ups to the new client.

```json
{
  "id": "675…", "title": "Website redesign", "description": "", "status": "active",
  "client": { "id": "675…", "name": "Ravi Kumar", "company": "Kumar Textiles" },
  "budget": 5000000, "amountPaid": 2000000, "balanceDue": 3000000,
  "payments": [{ "id": "675…", "amount": 2000000, "paidOn": "2026-12-01T00:00:00.000Z", "note": "Advance" }],
  "startDate": "2026-12-01T00:00:00.000Z", "dueDate": null, "createdAt": "…", "updatedAt": "…"
}
```

## Follow-ups

| Method | Path | Body / query | Result |
| ------ | ---- | ------------ | ------ |
| GET | `/follow-ups` | `range` = `all` (default) \| `upcoming` \| `overdue`, `status` = `pending` \| `done`, `client`, `project`, `today`, `page`, `limit` | `200` list |
| POST | `/follow-ups` | `client`*, `dueDate`*, `note`*, `project`, `status` | `201` follow-up |
| PATCH | `/follow-ups/:id` | any fields (at least one); `{ "status": "done" }` marks it done | `200` follow-up |
| DELETE | `/follow-ups/:id` | | `204` |

- `upcoming`: pending and due today or later, soonest first.
- `overdue`: pending and due before `today`.
- `status=done`: most recently completed first.
- `project` must belong to the given `client`.
- Marking done sets `completedAt`; setting `pending` clears it.

```json
{ "id": "675…", "note": "Chase invoice #12", "dueDate": "2026-12-10T00:00:00.000Z", "status": "pending", "completedAt": null,
  "client": { "id": "675…", "name": "Ravi Kumar", "company": "Kumar Textiles" },
  "project": { "id": "675…", "title": "Website redesign", "status": "active" }, "createdAt": "…", "updatedAt": "…" }
```

## Trying it with curl

```bash
API=http://localhost:5000/api
curl -c jar -H 'Content-Type: application/json' -d '{"name":"Asha","email":"asha@example.com","password":"password123"}' $API/auth/register
curl -b jar -H 'Content-Type: application/json' -d '{"name":"Ravi Kumar","company":"Kumar Textiles"}' $API/clients
curl -b jar "$API/clients?search=kumar"
curl -b jar "$API/dashboard/summary"
```
