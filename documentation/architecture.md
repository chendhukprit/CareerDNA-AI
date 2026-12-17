# Eight-section architecture · December 2026

Workspace.jsx owns authenticated navigation and versioned account saves. ResumeAnalyzer and the original assessment feed guidance.js and logic.js. Roadmap.jsx joins these recommendations with the selected target and per-role progress. Dashboard reads the same state. Discovery and Skill Intelligence use cached source data. Support sends optional requests through Flask.

Verification.jsx requests a randomized check from verification.py. SQLite migration 004 separates short-lived attempts from per-account skill results. The server consumes the attempt and saves feedback evidence transactionally. Account updates cannot assign quiz scores. Database restore clears pending attempts. See [handover](../PROJECT_HANDOVER.md) for scoring and service limits.

## Earlier architecture notes

# CareerDNA AI 2.0 architecture

## Components

```mermaid
flowchart LR
  Student --> React
  React -->|same origin or Vite proxy| Flask
  Flask --> Accounts --> SQLite
  Flask -->|temporary stream| PyPDF
  Flask --> Sources --> Export[Authorized JSON export]
  Flask --> Mentor
  Mentor -->|openai| OpenAI
  Mentor -->|ollama| Loopback[Ollama on server host]
  Flask --> Recovery -->|optional| SMTP
  React -->|user opens link| Directories
```

## Data model

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : owns
  USERS ||--o| PASSWORD_RESETS : requests
  USERS {
    int id PK
    string email UK
    string password_hash
    string version
    json state
  }
  SESSIONS {
    string token_digest PK
    int uid FK
    int expires
  }
  PASSWORD_RESETS {
    string token_digest PK
    int uid FK
    int expires
  }
```

## Save sequence

```mermaid
sequenceDiagram
  Student->>React: Edit progress
  React->>Flask: PUT /api/me with state and version
  Flask->>SQLite: Check session and update by owner and version
  alt Current version
    SQLite-->>React: New version via Flask
  else Concurrent change
    Flask-->>React: 409, reload saved data
  end
```

## HTTP contract

Use JSON and send X-Career with value 1 for mutations. Sessions use an HttpOnly, SameSite=Lax cookie. Error JSON includes message. Client-side career calculations live in src/logic.js. Account state contains profile, assessment, résumé analysis, learning progress, application records and optional saved interviews.

| Method and path | Input and result |
| --- | --- |
| GET /api/health | Public process status |
| POST /api/register | name, email and password, returns session and snapshot |
| POST /api/login | email and password, returns session and snapshot |
| POST /api/recover | email, sends a code when configured and registered |
| POST /api/reset | email, code and new password in password |
| POST /api/logout | Revokes current session |
| GET /api/me | state, version, ai configuration flag and provider label |
| PUT /api/me | state and version, returns replacement version |
| DELETE /api/me | password, deletes user and dependent sessions and codes |
| POST /api/upload-resume | Multipart resume, under 5 MiB including form overhead, unlocked PDF up to 15 pages |
| GET /api/sources | Cached items, status and optional import timestamp |
| POST /api/mentor | prompt up to 10,000 characters and optional expected provider label, returns answer |

## Sources and calculations

The directory registry in Discovery.jsx consists of manually maintained outbound links. No scraping or employer verification occurs. The optional export is a JSON array of objects with string values. Required fields are Type (Jobs, Internships or Hackathons), Title, Source and Link (HTTPS). Optional fields include Company, Location, Skills (comma-separated), Posted and Deadline (YYYY-MM-DD), Industry, Domain, Experience, Eligibility, Compensation, Rules and Last verified. Include original provenance and verification dates. Source-specific fields are displayed as supplied. Empty array means no records.

The server refreshes on request after the configured interval, deduplicates by Link and retains the last valid in-process cache if refresh fails. An import timestamp records local ingestion only. The portals hide expired deadlines. Trend charts use historical dated job records with skills, including closed listings. Each point is the percentage of that period's records mentioning the skill. Four consecutive 30- or 90-day windows end on the browser date. Changes are percentage points. Missing windows have no estimate. Narrow or changing samples do not establish wider market demand.

Matchmaker and dashboard picks share the deterministic function in src/recommendations.js. The following weights are design choices for sorting. There is no statistical model or hiring prediction.

| Evidence | Ranking points |
| --- | --- |
| Listed skills present in profile or résumé | Up to 50, proportional to rounded skill coverage |
| All role words in title, otherwise shared target topics excluding Communication | 20 for title, otherwise 5 per topic up to 15 |
| Preferred location or work setting | 10 |
| Preferred employment type or work setting | 10 |
| Interest in title, domain, skills or industry | 5 |
| A relevant topic checked off in Training | 5 |

Missing evidence adds zero. Newer publication dates and then title break ties. The skill percentage is displayed independently. Completed practice never changes that percentage. Location preferences are self-reported and cannot establish work authorization. Employer matches still require independent verification.

The server validates the workspace structure, nested results, five-answer score totals, topic lists and saved links before replacing a snapshot. Invalid updates return HTTP 400 without changing the version. Conflict checks still apply to valid updates.

Eligibility is separately evaluated against user-transcribed criteria. The résumé checklist awards up to 60 for skills, 15 for projects, 10 each for education and credentials and 5 for experience. Scores are based on terms and cannot establish competence or predict employment. The assessment result suggests a starting role unless the profile specifies one.

The original inventory retains five suggested certifications and nine learning resources. Several URLs redirect, including Docker's getting-started link to [Docker Learn](https://docs.docker.com/learn/). The older freeCodeCamp path remains alongside [current learning options](https://www.freecodecamp.org/learn/). Provider catalogues require confirmation of fees, availability and credential type.

## Scheduled public updates

The worker starts from app.py when run directly or from wsgi.py in Gunicorn. It checks SQLite once a minute and claims due sources inside an immediate transaction. There are at most three concurrent public requests per worker. Each has a 15-second socket timeout and a 12 MB response cap. Only fixed HTTPS endpoints are fetched. Redirects are disabled. Credentials and student profiles are never included. A sleeping host cannot refresh until it wakes. No third-party paid scheduler is required.

| Source | Signals and limitations |
| --- | --- |
| [Ashby public job postings](https://developers.ashbyhq.com/docs/public-job-posting-api) | Listed roles from Notion, Ramp, Replit, Linear, PostHog and Quora. International coverage varies. Links go to the published job page. Employment type or explicit intern titles identify internships. |
| [GitHub Blog](https://github.blog/) and [Cloudflare Blog](https://blog.cloudflare.com/) | RSS article titles, publication dates and publisher links. |
| [GitHub releases](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) | Latest published release from the React, Vue, Node.js, Rust and TypeScript repositories. Release activity and job demand are distinct signals. |

The feed_cache table stores each public source independently. If a refresh fails, the previous payload is marked stale. Job data is hidden after 24 hours, articles and releases after seven days. The manual export takes precedence for duplicate links. The browser checks for updates after login, every 30 seconds during startup and every 15 minutes thereafter. Refresh reads the server cache. The cache is also available from GET /api/sources, which returns items, news, registry, interval in seconds and optional import metadata.

Skills come from a fixed keyword vocabulary matched against titles and descriptions. A mention may be optional. Counts compare the publication dates of listings in the current sample, not a historical archive of all vacancies. A rising skill alert requires at least five qualifying jobs per compared window. The chart reports the actual sample sizes. Changing vacancy duration, location or employer coverage can change shares. No whole-market growth rate or hiring probability is implied.

For internships, compensation is displayed only if the board publishes it. Eligibility and closing text are short matching excerpts. Only explicit, valid ISO deadline dates are used in calendar calculations. Check other dates, time zones, eligibility and compensation on the employer page. The notification menu lists scheduled application events, recent internships published in the last week, approaching internship deadlines, rising terms and learning suggestions. Alerts appear inside the app only.

Daily practice draws from the next unfinished step, the target role and the day of the week. It is deterministic. AI drafts and résumé keyword reviews are generated only on submission through the configured provider. Current session drafts are editable. The separate public feed refresh never calls the AI provider.

## Interface and regression checks

The Inter font is served locally. Theme tokens and reusable controls live in index.css. Workspace and module styles live in workspace.css, App.css and insights.css. The responsive sidebar switches below 901 px. Ctrl or Command + K moves focus to search. Escape closes the current menu or mentor. Motion respects the operating system preference.

The Chrome and Edge harness uses the real production build and a temporary account. It audits WCAG A/AA tags with axe-core, checks navigation and horizontal overflow at 375, 768, 1024 and 1440 px, and exercises account, file, assessment, saved data, interview, mentor and dashboard flows. Set CAPTURE_UI=1 to save screenshots locally under frontend/.playwright. Automated checks cannot certify full WCAG conformance.

## Skill detection and review

The canonical list in frontend/src/skills.json is bundled into the client and copied into the server container. Python and JavaScript normalize Unicode and compare full terms and configured aliases. Tests in frontend/skill-cases.json exercise both implementations. ReactJS and React share one label, for example. C, C# and C++ remain distinct. Matches remain keyword evidence and may need review, especially single-letter skills.

The server stores a student's excluded terms in state.resume.excluded and requires them to be a subset of the extracted terms. This selection affects role comparisons, recommendations, progress planning and automatically supplied mentor context. It does not remove explicit profile entries, edit previously saved conversations or recalculate the original résumé checklist. A fresh upload replaces the analysis. Navigating away during extraction cancels the client request to prevent a delayed response from changing a later workspace.

Prior cached postings use the earlier vocabulary until refreshed. Existing résumé results keep their original detected terms because no source document is stored.


## AI and recovery checks

The server chooses the provider from its environment. The client includes the displayed label in each request. A mismatch returns HTTP 409 before model submission. Ollama uses a fixed loopback POST to /api/chat, a 900-token prediction cap and a non-streaming response. No OpenAI credential accompanies local requests. Provider responses are limited to 256 KiB. OpenAI and Ollama share per-user and global request limits.

Up to eight recent mentor exchanges stay in component memory. Follow-ups include at most 5,000 characters of recent conversation or draft within the overall prompt budget. Users can inspect the automatic context, exclude profile fields and clear the conversation. The profile checkbox does not redact text the student types or previous messages.

The browser harness captures a disposable reset code in its temporary test directory and tests rejection of an invalid code, password replacement, sign-in and access to the original workspace. Backend tests also cover expiration, single use, delivery failure and session invalidation. A temporary loopback HTTP server tests the Ollama transport separately from model quality.
