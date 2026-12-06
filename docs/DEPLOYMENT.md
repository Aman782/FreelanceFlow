# Deploying FreelanceFlow

Target setup: **GitHub** (code + CI) → **Render** (static site + API) → **MongoDB Atlas** (database).
Everything below fits in the free tiers. Allow about 30 minutes the first time.

```
Browser ──► freelanceflow-web (Render static site)
               ├── /assets, /index.html   served directly
               └── /api/*  ── rewrite ──► freelanceflow-api (Render web service) ──► MongoDB Atlas
```

## 0. Push the code to GitHub

```bash
cd freelanceflow
git init
git add .
git commit -m "FreelanceFlow v1"
git branch -M main
git remote add origin https://github.com/<you>/freelanceflow.git
git push -u origin main
```

Run `npm install` in `server/` and `client/` locally before committing, and commit
both `package-lock.json` files. CI and Render use `npm ci`, which requires them.

Then open the **Actions** tab on GitHub and wait for the CI run to go green.

## 1. Create the database (MongoDB Atlas)

1. Sign in at https://cloud.mongodb.com and **create a free cluster** (M0).
   Choose a region close to your Render region, e.g. AWS Mumbai or Singapore.
2. **Database Access → Add New Database User**
   - Authentication: password. Use the **Autogenerate** button and copy the password.
   - Built-in role: **Read and write to any database**. (Optionally restrict to the
     `freelanceflow` database under "Specific Privileges".)
3. **Network Access → Add IP Address**
   - Render's free services don't have one fixed outbound IP. In the Render
     dashboard, open the API service → **Connect → Outbound** to see the IP ranges
     for its region, and add each range here.
   - If you can't find them, `0.0.0.0/0` (allow from anywhere) works, but then the
     database password is your only protection, so keep it long and random.
4. **Connect → Drivers** and copy the connection string. Put the password in and
   add the database name before the `?`:

   ```
   mongodb+srv://freelanceflow:<password>@cluster0.abcde.mongodb.net/freelanceflow?retryWrites=true&w=majority
   ```

   If the password contains special characters (`@ : / ? #`), URL-encode them.

## 2. Create both services on Render (Blueprint)

1. Sign in at https://dashboard.render.com and connect your GitHub account.
2. **New → Blueprint**, pick the `freelanceflow` repository. Render reads `render.yaml`
   and shows two services: `freelanceflow-api` and `freelanceflow-web`.
3. When asked for `MONGODB_URI`, paste the Atlas connection string from step 1.
   `JWT_SECRET` is generated automatically.
4. Click **Apply**. The first deploy takes a few minutes.

### Check the API URL used by the rewrite rule

The static site forwards `/api/*` to `https://freelanceflow-api.onrender.com`. If
that name was taken, Render gives your API a URL with a suffix, e.g.
`https://freelanceflow-api-x1y2.onrender.com`. In that case:

1. Copy the real URL from the API service's page.
2. Update the `destination` of the `/api/*` rule in `render.yaml`
   (or in the dashboard: static site → **Redirects/Rewrites**).
3. Commit and push. Render redeploys.

## 3. Verify the deployment

1. `https://<api-url>/api/health` → `{"data":{"status":"ok","database":"connected",…}}`
   - `database: "disconnected"` or a crash in the logs usually means Atlas Network
     Access is blocking Render, or the connection string or password is wrong.
2. `https://<web-url>/api/health` → the same JSON. This proves the rewrite works.
3. Open `https://<web-url>` and run the smoke test:
   - [ ] Register a new account → you land on the dashboard
   - [ ] Refresh the page → you're still logged in (cookie works)
   - [ ] Add a client → search for it
   - [ ] Create a project with a budget → record a payment → balance updates
   - [ ] Add a follow-up for today → it appears on the dashboard → mark it done
   - [ ] Open a project page directly by URL in a new tab (deep link works)
   - [ ] Log out → private pages redirect to login
   - [ ] Repeat login in **Safari** (or on an iPhone) to confirm the cookie is accepted
   - [ ] Resize to phone width → menu button and card layouts appear

## 4. How deploys work from now on

- Push to `main` → GitHub Actions runs the tests → if they pass, Render deploys
  (`autoDeployTrigger: checksPass` in `render.yaml`).
- Render sends `SIGTERM` to the old API instance; the server finishes in-flight
  requests and closes the database connection before exiting.

## Production configuration (what's already set)

| Setting | Where | Why |
| ------- | ----- | --- |
| `NODE_ENV=production` | render.yaml | Secure cookies, trust proxy, quieter errors |
| `trust proxy` = `TRUST_PROXY_HOPS` | app.js | Real client IPs behind Render's proxy (rate limiting) |
| helmet | app.js | Security headers on API responses |
| Security headers on the static site | render.yaml `headers` | Clickjacking and MIME-sniffing protection |
| Immutable caching for `/assets/*` | render.yaml `headers` | Fast repeat visits; file names change on every build |
| `/api/health` health check | render.yaml | Render only routes traffic to a healthy instance |
| Graceful shutdown | server.js | Zero dropped requests during deploys |

## Troubleshooting

| Symptom | Likely cause / fix |
| ------- | ------------------ |
| First request takes ~1 minute | Free API instance was asleep. The UI shows "Waking up the server…". Upgrade the API to a paid plan to keep it awake. |
| Logged in, but refreshing logs you out | The browser isn't sending the cookie back: you're probably calling the API URL directly instead of going through the static site's `/api` rewrite. Always use the web URL. |
| `404` for `/api/...` on the web URL | The rewrite rule is missing or points at the wrong API URL (step 2). |
| Deep link like `/projects/abc` shows Render's 404 | The `/*` → `/index.html` rewrite is missing, or listed before the `/api/*` rule. |
| API crashes at start with "Invalid environment configuration" | A variable is missing or invalid; the log lists which. |
| "Could not connect to MongoDB" | Atlas Network Access, wrong password, or an unencoded special character in the URI. |
| Everyone hits the login rate limit together | The proxy count is wrong, so every request appears to come from Render's IP. Try `TRUST_PROXY_HOPS=2`. |

## Optional: custom domain

Add your domain to the **static site** only (Settings → Custom Domains) and follow
Render's DNS instructions. The API stays private behind the `/api` rewrite, so the
cookie remains first-party.
