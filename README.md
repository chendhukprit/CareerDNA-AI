# CareerDNA-AI

CareerDNA AI is a web-based career assessment and resume analysis system that helps students identify their skills, explore suitable career paths, and discover learning resources using React, Python, Flask, and PyPDF.

## CareerDNA AI 2.0

Discover Your Potential. Build Your Future.

Resume Intelligence opens first. Career Assessment, Career Roadmap, Skill Demand, Opportunities, CareerDNA Support, Profile & Settings and Dashboard follow. The roadmap covers Overview, Skill Gap, Skill Verification, Certifications and Explore Other Roles.

Migration 004 adds quiz attempts and results. Back up before starting the upgraded server. Each student can have one pending check for 30 minutes. The server draws five questions from a six-question foundations bank, shuffles options and grades one submission. Four correct answers provide evidence for that skill in recommendations. A retake replaces the previous result. This short exercise cannot establish professional proficiency. Unsupported skills stay untested.

The optional local provider accepts OLLAMA_PORT (default 11434). See the handover for model selection and offline behavior.

Start with the five questions or select a role in Career Roadmap. Detect skills from a searchable PDF, inspect job sample trends and practice missing topics. See [current handover](PROJECT_HANDOVER.md). The original inventory is in [inventory.json](documentation/inventory.json). See [progress](PROGRESS.md) and [architecture](documentation/architecture.md).

### Run locally on Windows

Tested with Node 24 and Python 3.12. Run from the repository root in PowerShell. If the Python launcher is unavailable, use your installed Python executable for the first line.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r frontend/backend/requirements.txt
Set-Location frontend
npm.cmd ci
npm.cmd run build
..\.venv\Scripts\python.exe backend/app.py
```

Open [the local app](http://127.0.0.1:5000). For hot reload, keep Flask running and run `npm.cmd run dev` in a second terminal inside frontend. Open the printed Vite address. Its /api proxy forwards requests to Flask. Flask serves the last production build at port 5000.

SQLite initializes on first start. Back up the database before changing schema. Numbered SQL migrations use PRAGMA user_version. The default file is frontend/backend/career.sqlite. Use DATABASE_PATH to choose another writable location. Old browser records remain on the original device and are never automatically assigned to a signed-in account.

### Live discovery and daily insights

Launch with backend/app.py or the container entry point. The scheduler runs while the Flask service is awake. It fetches public job postings, engineering articles and releases without credentials. The first load may show sources updating. Open Skill Demand for job keyword trends or Opportunities for listings. The backend retains news and release feeds. Expand Sources to inspect each retrieval time.

Set LIVE_UPDATES=0 to disable scheduled outbound requests. LIVE_SECONDS defaults to 21600 (six hours) with a one-hour minimum. This is separate from the optional operator import. Existing SQLite databases receive migration 003 on startup. Run `python backend/check_live.py` inside frontend for an isolated public-source connectivity check. No account data is sent. The optional AI and email integrations remain independent.

### Gemini

The backend reads frontend/backend/.env directly for Gemini. Use AI_PROVIDER=gemini and GEMINI_MODEL=gemini-3.5-flash-lite, with GEMINI_API_KEY stored privately. Never put the key in a Vite variable. Environment settings override local file settings. The server uses Python HTTPS without an additional SDK. For deployment inject the three settings as server secrets. The private file is excluded from Git and Docker.

From frontend, run python backend/mentor.py to verify model access. Add --generate to send a short generic test question. This consumes provider quota. Check the project tier and [Google pricing](https://ai.google.dev/gemini-api/docs/pricing). Avoid private data when using the free tier.

### Optional local AI

See [provider setup and live diagnostic](PROJECT_HANDOVER.md#enabling-ai). Optional guidance uses the same authenticated server endpoint throughout the app. Student Problem Solver shares the last three exchanges on follow-up and clears context when leaving the tool. Keep private details out of prompts.

If [Ollama](https://docs.ollama.com/api/chat) is running on the same host as Flask, select a previously installed local chat model. In PowerShell, from frontend, use the following before starting Flask.

```powershell
ollama list
$env:AI_PROVIDER = "ollama"
$env:AI_MODEL = Read-Host "Exact installed model name including its tag"
..\.venv\Scripts\python.exe backend/app.py
```

The app does not download a model. Select a local model that fits your hardware and verify your Ollama configuration before processing personal information. The connector sends requests to 127.0.0.1 on port 11434, ignores proxy settings and refuses redirects. For a private container network, set OLLAMA_HOSTNAME to ollama or host.docker.internal if that address reaches your private service. Socket timeout is 35 seconds. Failed requests never switch to another provider.

CareerDNA Support checks whether the selected model is visible. Use **Recheck connection** to repeat the check. A successful model lookup cannot guarantee generation, credit or quota. Requests share daily limits. Profile sharing starts off. Review the topic and any selected market summary before sending. Run `python backend/mentor.py` from frontend in the same environment to diagnose the connection without sending student data.

### Personalize recommendations

In Profile & Settings enter your interests, skills and location preferences. Account skills, résumé mentions and graded quiz results remain distinct. A target role requires an explicit choice.

### Optional configuration

[Environment template](frontend/backend/.env.example) lists server variables. Set process environment variables before launching Flask. The template is not loaded automatically. Use a secret manager on hosted systems.

- AI_PROVIDER defaults to openai. AI_KEY and AI_MODEL enable OpenAI Chat Completions. Select an account-supported model accepting max_completion_tokens. Requests time out after 25 seconds. Limits apply per account (30 daily) and server (AI_DAILY_LIMIT, default 100 daily). Requests may incur provider charges. No key is needed for the assessment, training plan, résumé checklist or directories.
- SMTP_HOST, SMTP_USER, SMTP_PASSWORD and SMTP_FROM enable recovery. Set SMTP_SECURITY to `ssl` for implicit TLS (default port 465) or `starttls` for a required TLS upgrade (default port 587). Leave SMTP_PORT empty unless the provider specifies a different port. Authentication requires encrypted transport. Codes expire after 15 minutes. A successful reset revokes existing sessions.
- CAREER_FEED points to an authorized local UTF-8 JSON export. REFRESH_SECONDS defaults to 900. See [source format and methodology](documentation/architecture.md).
- Set HTTPS_ONLY=1 when serving over HTTPS. Restrict database and backup access. No uploaded PDFs are retained by the application.
- Résumé uploads accept unlocked, searchable PDFs up to 5 MiB and 15 pages. A separate Python process reads each document with a 10-second timeout and a 200,000-character extraction limit. Linux also limits each parser to 256 MiB of virtual memory and 6 seconds of CPU time with a hard stop at 7 seconds. Allow for concurrent uploads when sizing the container. The worker still runs under the application account.

### Test from frontend

```powershell
npm.cmd run lint
node baseline.mjs
node logic.test.mjs
node recommendations.test.mjs
node skills.test.mjs
node dev.test.mjs
npm.cmd run build
..\.venv\Scripts\python.exe -m unittest discover -s backend
..\.venv\Scripts\python.exe backend/check_deployment.py
..\.venv\Scripts\python.exe backend/browser_test.py
```

The browser test uses local Google Chrome by default. Set `$env:TEST_BROWSER="msedge"` before running it to use installed Microsoft Edge. It runs the built client through Flask using temporary records, axe-core accessibility scans, synthetic PDF content, a fixture feed, a mocked AI transport and a temporary mailbox. The separate SMTP test needs OpenSSL to generate a temporary certificate and exercises both encrypted modes on loopback. No live credentials are needed.

The deployment check stages the Dockerfile runtime files locally, tests a restart, then backs up and restores a temporary account and signs in again. It uses installed Python dependencies. Run a separate container test before hosting to verify the image, Gunicorn and disk permissions. The blueprint checks `/api/ready`, which returns 503 if the built index is missing or the database cannot open a write transaction and read the required tables. Use `/api/health` for liveness.

### Database recovery

Run these commands from the backend directory with Python 3.12. Replace the example paths with private, access-controlled locations. Use a fresh destination filename for each run. The destination directory must exist and support hard links.

```sh
python database_copy.py backup /data/career.sqlite /backups/snapshot.sqlite
python database_copy.py restore /backups/snapshot.sqlite /data/recovered.sqlite
```

Backup can run while the application is online. It copies committed data, including personal information, password hashes and session records. The files are unencrypted. Use encrypted storage, restrict permissions, keep a protected off-host copy and follow a retention schedule. The command accepts schema versions 3 and 4 and checks database integrity and foreign keys before publishing the copy.

Restore only from a trusted backup. The restore command clears sessions and password reset codes in the new database. It leaves the original and the backup unchanged. Before switching databases, stop writes, preserve the current database and reconcile changes since the snapshot, especially account deletions and password changes. Set DATABASE_PATH to the recovered file, restart the service and check readiness and sign-in. Keep writes paused until verification succeeds so you can switch back without losing intervening changes.

For Firefox, run the following in frontend. The browser download stays in the ignored test cache.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $PWD '.playwright'
node node_modules/playwright-core/cli.js install firefox
$env:TEST_BROWSER = "firefox"
..\.venv\Scripts\python.exe backend/browser_test.py
```

### Applying to a listing

Use Compare with a job description on your résumé, or compare directly from an opportunity. Paste only relevant text. Skill coverage counts recognized mentions, including optional terms. Prepare application passes the selected listing to a support tool. Verify current details before applying.

### Résumé analysis

Upload a searchable PDF of up to 5 MiB and 15 pages. Detected terms, the general ATS estimate and up to 12,000 characters of extracted text are saved to the account. Replacing or deleting a résumé removes the prior analysis from active state. Backups can retain older copies. The original file is available on the upload page until you navigate away. Re-upload older analyses for new checks.

### Deployment preparation

The Dockerfile builds the client and runs Gunicorn as an unprivileged user. The [Render configuration](RENDER.md) selects a free, disposable preview. Accounts and saved progress can disappear on restart. Use persistent storage before accepting real student data.

Before hosting, review repository history for earlier PDFs, use a clean private deployment source, check disk ownership for the career user, configure TLS, trusted proxy rate limiting, backups, resource limits for PDF parsing and provider budgets. Validate /api/health, registration, sign-in, persistence after restart and deletion in staging. Use one instance for SQLite. For multiple instances, port SQL and migrations to PostgreSQL, replace placeholders and SQLite pragmas, import users and versioned JSON into JSONB, invalidate sessions, reconcile counts and use shared storage for limits and feed caching.
