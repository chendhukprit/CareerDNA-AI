# CareerDNA AI on Render

## Release gates

The existing public repository has six private documents under the old uploads path. Restrict access before releasing. Include the six pending deletions in the next normal update to main. They remain available in earlier commits and potentially in forks or clones. Handle historical removal separately with the repository owner. Keep checkpoint branches local.

Use the free configuration for a disposable demonstration with synthetic accounts only. For real students, first arrange durable storage and tested backups. The current schema and migrations use SQLite. A PostgreSQL URL cannot be used as DATABASE_PATH. Keeping SQLite requires one instance and a persistent, writable volume at /data. Render disks require a paid service and separate approval. Test the volume with the non-root career user and restore a backup before accepting real accounts.

## Deployment settings for a future approved release

Use the existing GitHub repository, main branch, repository root, render.yaml and Docker runtime. The initial Blueprint creation launches a deployment. Subsequent automatic deployments are off. Keep secrets out of Git, Vite variables, build arguments and logs.

The Dockerfile uses Node 24 to run npm ci and npm run build in the client stage. Python 3.12 installs frontend/backend/requirements.txt. Flask serves the compiled assets and /api on one origin. The Vite loopback proxy is local development only. Leave the Render command overrides empty. The image starts in /app/backend with

```sh
exec gunicorn --bind 0.0.0.0:${PORT:-8000} --timeout 45 --workers 1 --threads 4 wsgi:app
```

Render assigns PORT. The image sets HTTPS_ONLY=1 and DATABASE_PATH=/data/career.sqlite. The Blueprint sets AI_PROVIDER=gemini, LIVE_UPDATES=1 and LIVE_SECONDS=21600. Enter GEMINI_API_KEY privately in Render when prompted. For an existing service, add the secret manually in Environment. GEMINI_MODEL optionally overrides the application's default. AI_DAILY_LIMIT is optional. Review provider quotas and access before exposing a public demo.

Leave unused optional variables unset. The empty template lists names only. Blank numeric variables can override working defaults. SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_SECURITY and SMTP_PORT configure recovery email. Free web services block outbound ports 25, 465 and 587. Use a supported secure alternative port and test delivery before advertising recovery. CAREER_FEED and REFRESH_SECONDS control the optional operator import. No import is required for the public feeds.

Free instances sleep after 15 idle minutes. Refresh runs inside the worker while awake and checks for overdue data on startup. Local accounts, saved analysis, sessions and caches can disappear on restart, redeploy or spin-down. PDF extraction uses a subprocess and needs no persistent uploads directory. The free monthly allowance is shared across the workspace.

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

Check /api/ready for HTTP 200 and load the homepage. After an approved staging deployment, test HTTPS sign-in, PDF analysis, account recovery, AI, refresh timestamps and storage retention across restart using synthetic data.

See [Render Free](https://render.com/docs/free), [Blueprint settings](https://render.com/docs/blueprint-spec) and [persistent disks](https://render.com/docs/disks).
