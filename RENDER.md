# CareerDNA AI on Render

## Setup after owner approval

Keep the existing private repository, service, URL, branch, Docker runtime, root directory and free plan. Earlier commits still contain personal documents. Keep repository access restricted. No account creation, external migration or deployment is part of the local update.

### Durable accounts

1. After approval, create a Free project at [Neon](https://console.neon.tech/) in a region close to the existing Render service. Use a dedicated empty database and restricted project access.
2. In Neon, select Connect, the intended branch, database and role. Enable connection pooling. Copy the complete PostgreSQL connection string privately. The account adapter requires certificate and hostname verification. Keep TLS enabled.
3. At the approved rollout, use the existing Render service's Environment panel to supply DATABASE_URL as a secret. Keep DATABASE_PATH as the SQLite path for replaceable feed caches. The app refuses to start on Render without DATABASE_URL. The readiness endpoint checks both stores.
4. First launch creates account tables in PostgreSQL. Review database permissions before public use. Test registration, saves, logout, login, account isolation and restart on a staging database. Validate backups and restoration.
5. Existing SQLite accounts are not transferred by the switch. Before any Render restart or deployment, obtain an authorized, encrypted export of the existing live SQLite file if there are records to retain. Free instance local data can disappear. If an export is inaccessible, pause and resolve that before proceeding. A separate approved data transfer and count reconciliation are necessary. Do not copy sessions, pending codes or access tokens.
6. Locally, accounts persist in frontend/backend/career.sqlite unless DATABASE_PATH is set. Migration 005 retains profiles and existing account passwords. Never treat the email field as proof of ownership.

[Neon Free limits](https://neon.com/pricing) currently include 100 CU-hours per project per month, 1 GB per project and compute suspension after five idle minutes. Monitor storage, compute and network quotas. Restoration history is limited.

### Account access

Registration creates an account directly with a hashed password. Login uses the existing email address and password. Email challenge and reset routes are disabled. No mail credentials are required. Reintroducing email verification later requires an explicit application change and testing.

## Deployment settings for a future approved release

Use the existing GitHub repository, main branch, repository root, render.yaml and Docker runtime. The initial Blueprint creation launches a deployment. Subsequent automatic deployments are off. Keep secrets out of Git, Vite variables, build arguments and logs.

The Dockerfile uses Node 24 to run npm ci and npm run build in the client stage. Python 3.12 installs frontend/backend/requirements.txt. Flask serves the compiled assets and /api on one origin. The Vite loopback proxy is local development only. Leave the Render command overrides empty. The image starts in /app/backend with

```sh
exec gunicorn --bind 0.0.0.0:${PORT:-8000} --timeout 45 --workers 1 --threads 4 wsgi:app
```

Render assigns PORT. The image sets HTTPS_ONLY=1 and DATABASE_PATH=/data/career.sqlite. The Blueprint sets AI_PROVIDER=gemini, LIVE_UPDATES=1 and LIVE_SECONDS=21600. Enter GEMINI_API_KEY privately in Render when prompted. For an existing service, add the secret manually in Environment. GEMINI_MODEL optionally overrides the application's default. AI_DAILY_LIMIT is optional. Review provider quotas and access before exposing a public demo.

Leave unused optional variables unset. The empty template lists names only. Blank numeric variables can override working defaults. CAREER_FEED and REFRESH_SECONDS control the optional operator import. No import is required for the public feeds.

Free instances sleep after 15 idle minutes. Refresh runs inside the worker while awake and checks for overdue data on startup. Hosted account data belongs in PostgreSQL. Local feed caches can disappear on restart, redeploy or spin-down. PDF extraction uses a subprocess and needs no persistent uploads directory. The free monthly allowance is shared across the workspace.

## Verification

Run from frontend with dependencies installed and an isolated test environment.

```sh
npm run lint
npm run build
node --test *.test.mjs
python -m unittest discover -s backend
python backend/check_deployment.py
python backend/browser_test.py
python backend/check_live.py
```

The browser suite requires Chrome. The live check contacts public sources. The deployment test stages the selected runtime files and exercises a temporary database. To verify the actual container locally from the repository root on a Docker host, use disposable data.

```sh
docker build -t careerdna-check .
docker run --rm -p 127.0.0.1:10000:10000 -e PORT=10000 -e LIVE_UPDATES=0 careerdna-check
```

Check /api/ready for HTTP 200 and load the homepage. After an approved staging deployment, test HTTPS sign-in, PDF analysis, logout, AI, refresh timestamps and storage retention across restart using synthetic data.

See [Render Free](https://render.com/docs/free), [Blueprint settings](https://render.com/docs/blueprint-spec) and [persistent disks](https://render.com/docs/disks).
