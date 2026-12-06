# FreelanceFlow

A lightweight client and project management app for freelancers. Keep track of
clients, projects, budgets, payments and follow-ups, with a dashboard that shows
what's owed and what needs attention this week.

## Features

- **Accounts**: register, log in, log out. Sessions use a secure HTTP-only cookie.
- **Dashboard**: client count, active projects, total budget, pending payments,
  follow-ups due this week, projects by status, active work with payment progress.
- **Clients**: create, view, edit, delete; search by name, company or email; sort; paginate.
- **Projects**: create, view, edit, delete; filter by status and client; search; sort.
- **Payments**: record payments against a project's budget; balance and progress update automatically.
- **Follow-ups**: dated reminders per client (optionally per project); upcoming,
  overdue and done views; tick off as done.
- **Responsive UI**: sidebar on desktop, slide-in menu on phones, tables that turn into cards.
- **Loading, empty and error states** everywhere, plus a "waking up the server"
  notice for free-tier hosting.

## Tech stack

| Layer    | Technology                                                             |
| -------- | ---------------------------------------------------------------------- |
| Frontend | React 19, Vite 8, React Router 8, Tailwind CSS 4, lucide-react icons    |
| Backend  | Node.js, Express 5, REST, zod validation                               |
| Database | MongoDB Atlas, Mongoose 9                                              |
| Auth     | bcrypt password hashing, JWT in an HTTP-only cookie, rate-limited login |
| Testing  | Node test runner + supertest + in-memory MongoDB; Vitest + Testing Library |
| Hosting  | Render (static site + web service), GitHub Actions CI                  |

## Project structure

```
freelanceflow/
├── client/                      React app
│   ├── src/
│   │   ├── api/                 http.js (fetch wrapper) + endpoints.js
│   │   ├── components/          ui/ (design system), layout/, clients/, projects/, followUps/, dashboard/
│   │   ├── context/             AuthContext (session), ToastContext (notifications)
│   │   ├── hooks/               useApi, useForm, useQueryParams, …
│   │   ├── layouts/             AppLayout (sidebar + top bar), AuthLayout
│   │   ├── pages/               one file per screen
│   │   ├── routes/              ProtectedRoute, PublicOnlyRoute
│   │   └── utils/               money, dates, constants
│   └── vite.config.js           dev proxy, Tailwind, Vitest
├── server/                      Express API
│   ├── src/
│   │   ├── config/              env validation, database connection
│   │   ├── models/              User, Client, Project (+ payments), FollowUp
│   │   ├── validators/          zod schemas for every request
│   │   ├── middleware/          requireAuth, validate, errorHandler, rate limits, …
│   │   ├── controllers/         request handlers
│   │   ├── routes/              URL → middleware → controller
│   │   ├── utils/               ApiError, cookies, passwords, dates, pagination
│   │   ├── app.js               builds the Express app (used by tests)
│   │   └── server.js            entry point: connect DB, listen, shut down cleanly
│   └── tests/                   unit/ and api/ test suites
├── docs/                        ARCHITECTURE.md, API.md, DEPLOYMENT.md
├── render.yaml                  Render Blueprint (both services)
└── .github/workflows/ci.yml     tests + build on every push
```

## Running locally

### Prerequisites

- **Node.js 22.22+** (24 LTS recommended; see `.nvmrc`). Check with `node -v`.
- **MongoDB**: either a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
  (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#1-create-the-database-mongodb-atlas))
  or MongoDB Community Server installed locally.

### 1. API (terminal 1)

```bash
cd server
npm install
cp .env.example .env            # Windows PowerShell: Copy-Item .env.example .env
```

Edit `server/.env`:

- `MONGODB_URI`: your Atlas connection string, or keep the local default.
- `JWT_SECRET`: generate one with
  `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`

```bash
npm run dev                     # http://localhost:5000, restarts on file changes
```

`http://localhost:5000/api/health` should return `"status": "ok"`.

### 2. Web app (terminal 2)

```bash
cd client
npm install
npm run dev                     # http://localhost:5173
```

Open http://localhost:5173 and create an account. Vite forwards `/api` requests to
port 5000, so no CORS or extra configuration is needed.

## Scripts

| Folder | Command              | What it does                                            |
| ------ | -------------------- | ------------------------------------------------------- |
| server | `npm run dev`        | API with auto-restart, reads `server/.env`              |
| server | `npm start`          | API for production (env vars come from the host)        |
| server | `npm test`           | All server tests (unit + API, in-memory MongoDB)        |
| server | `npm run test:unit`  | Only the fast unit tests (no database)                  |
| client | `npm run dev`        | Vite dev server with `/api` proxy                       |
| client | `npm run build`      | Production build into `client/dist`                     |
| client | `npm test`           | Frontend tests (Vitest)                                 |

## Environment variables

Only the API has environment variables. The frontend calls the relative path `/api`
and needs none.

| Variable              | Required | Default                 | Description                                                  |
| --------------------- | -------- | ----------------------- | ------------------------------------------------------------ |
| `NODE_ENV`            |          | `development`           | `development`, `test` or `production`                        |
| `PORT`                |          | `5000`                  | Port to listen on (Render sets this itself)                  |
| `MONGODB_URI`         | ✔        |                         | MongoDB connection string                                    |
| `JWT_SECRET`          | ✔        |                         | Random string of at least 32 characters                      |
| `JWT_EXPIRES_IN`      |          | `7d`                    | Session length: `15m`, `12h`, `7d`…                          |
| `BCRYPT_ROUNDS`       |          | `12`                    | Password hashing cost (4–15)                                 |
| `AUTH_RATE_LIMIT_MAX` |          | `20`                    | Login/register attempts per IP per 15 minutes                |
| `TRUST_PROXY_HOPS`    |          | `1` in production, else `0` | Proxies in front of the API (for real client IPs)      |

The server validates these at startup and refuses to start, with a clear list of
problems, if anything is missing or invalid.

## Testing

```bash
cd server && npm test      # 37 unit tests + API suites against an in-memory MongoDB
cd client && npm test      # utilities, API client, routing, login form, UI components
```

The first server run downloads a MongoDB binary (around 100 MB) for the in-memory
database; later runs use the cached copy. GitHub Actions runs both suites and the
production build on every push and pull request.

## Deployment

The app deploys to Render (frontend + API) with MongoDB Atlas, using the
`render.yaml` Blueprint. Step-by-step guide: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): design, data model, security, and the reasoning behind each decision
- [docs/API.md](docs/API.md): every endpoint, with request and response examples
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Atlas + Render + GitHub, plus troubleshooting

## Security at a glance

- Passwords hashed with bcrypt; never returned by the API.
- Sessions in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production); JavaScript can't read them.
- Every query is scoped to the logged-in user; other users' records return 404.
- All input validated with zod; unknown fields stripped; JSON-only request bodies.
- Rate-limited login and registration, security headers via helmet, no stack traces in responses.

## Known limitations (v1)

- One currency per account.
- No password reset or email verification (needs an email provider).
- Client dropdowns in forms show up to 100 clients.
- Free Render instances sleep after 15 idle minutes; the first request then takes up to a minute.
