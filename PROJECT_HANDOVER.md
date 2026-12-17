# CareerDNA AI · Student workspace

## Application-specific guidance

- In Resume Intelligence, open Compare with a job description. In Opportunities, open Compare résumé with this listing. JobReview.jsx and application.js count distinct recognized mentions against the active résumé. Optional and required terms may both appear. Quiz evidence is separate. This comparison cannot predict interview selection and does not modify the general estimate.
- On a job or internship, Prepare application opens the selected CareerDNA Support tool with the cached posting. Review and edit the position and organization before submitting. Leaving the tool clears the selection. Actual availability and eligibility must be checked at the original source.
- GuidanceAI.jsx keeps up to three exchanges per open panel in memory. Clear AI context resets that panel. Only recognized terms from pasted job descriptions are included in the comparison prompt. Typed questions and bullets are sent if the user chooses to submit them. Avoid personal identifiers. Local bullet checks cover contribution, method, context, measurable scope and length. These rules cannot verify a claim.
- Run node application.test.mjs from frontend to test alias deduplication, missing terms, quiz separation and bullet feedback. Browser fixtures exercise application handoff, comparison, résumé prompt privacy and follow-up context. No student data migration is needed.

## AI assistance and ATS refinement · 16 December 2026

Gemini is configured for local use through the private backend .env. Model inventory and real text generation succeeded. No billing settings were changed. The provider determines project quota and billing status. Check Google AI Studio before using a different project. No paid add-ons, web grounding or automatic fallback provider are enabled.

- Workspace.jsx, workspace.css and insights.css remove the global search, palette and keyboard binding. Core.jsx and the navigation now use Skill Demand. Local listing and certification searches remain available.
- GuidanceAI.jsx supplies an opt-in question and context preview in ResumeAnalyzer, RoleSummary, Roadmap, Verification, Core and Discovery. The résumé request includes detected terms, role, missing terms, ATS factors and optional student-entered text. No original PDF, automatic excerpt or filename is sent. The student must redact any private details they paste. Review model suggestions before using them. Quiz assistance appears after grading.
- skills.py recognizes additional heading variants and excludes common student IDs and standalone years from contact and achievement evidence. Suggestions are prioritized by missed points within each priority. Re-upload for a fresh analysis. Scores remain deterministic and independent of model availability. Role keywords do not affect general compatibility.
- Support.jsx uses the authenticated mentor.py endpoint for all four tools, including optional model questions and answers in mock mode. Student Problem Solver retains up to three exchanges in memory, capped at 2,000 characters per turn. Clear conversation, change profile sharing or leave the tool to reset. No conversation is written to the account. Provider retention policies may apply.
- Current listing queries use a limited keyword match against cached sources. Confirm availability at the linked provider. No general live web search is configured. Wording and freshness can limit matches. The coach is instructed to flag unavailable information. AI output can still be wrong.
- Server limits apply to generation across modules. Each account can make 30 requests per day, with a shared AI_DAILY_LIMIT of 100 by default. Health checks allow 30 per account in five minutes. Requests never automatically switch providers.

## Final refinement · 16 December 2026

Use [README](README.md) for installation, deployment and test commands. From frontend run npm.cmd run build followed by python backend/app.py. The default address is http://127.0.0.1:5000. Restart the backend after upgrading. Existing version 4 databases need no new migration. Preserve private history and secure backups because older commits contain PDFs.

## Changes by file

All implementation paths below are relative to frontend.

- public/brand/{icon,light,dark}.svg supply the connected growth mark through the existing BrandLogo.jsx and favicon. The palette and typography are unchanged.
- src/Workspace.jsx, Identity.jsx, Tools.jsx and path.js start students in Resume Intelligence and put Dashboard last. Core.jsx derives the dashboard from current account data. The old fallback ranked careers from market data alone. A fresh dashboard now requires actual activity before showing a result. Previous profiles, selected targets and quiz history remain intact.
- backend/app.py, skills.py, state_validation.py and src/ResumeAnalyzer.jsx replace skill confirmation with automatic extraction, contextual exclusions, ATS factors and actionable guidance. A failed upload leaves the active analysis in place. One active analysis includes a private 12,000-character preview. Deleting or replacing it clears that preview from active state. No persistent original PDF or OCR. The local View PDF link expires when leaving the page. The legacy resume_score API field is separate and never displayed as ATS.
- General ATS points cover readability (15), email (8), phone (7), standard headings (10), skills (15), education (10), projects or experience (15), line structure (5), measurable actions (10) and length (5). At least 50 words and 25 distinct terms are needed. This heuristic uses extracted text only. Role keywords are shown separately. English heading patterns and dictionary matching can miss synonyms and cannot validate experience.
- src/App.jsx, RoleSummary.jsx and logic.js retain the original five-question scoring. The result explains an initial interest direction. Choosing a target is explicit. Roadmap.jsx, Verification.jsx, Actions.jsx, Core.jsx and Discovery.jsx now link to five roadmap tabs. Weekly plans, progress cards, the standalone tutorials tab and comparison report are gone. Legacy progress remains in storage. The nine quiz banks cover foundations only.
- src/Support.jsx, coaching.js and backend/mentor.py provide four tools. Project generation is removed. Editable drafts support opt-in profile sharing. Practice and mock interviews offer examples and written feedback. Local checks examine wording and structure. A configured model can evaluate correctness, subject to human review. The solver uses topic-specific offline guidance and asks for clarification outside its coverage. Only explicit AI actions call generation.
- browser.mjs, backend/browser_test.py and backend/test_skills.py cover navigation, replacement, preview persistence, scoring, removed controls and support flows. README.md records the revised workflow.

## Enabling AI

Run the commands from frontend in the same PowerShell environment as Flask. Use the Python interpreter where requirements.txt is installed. The Gemini connector reads AI_PROVIDER, GEMINI_API_KEY and GEMINI_MODEL from frontend/backend/.env. Server environment variables take precedence. Set AI_PROVIDER=gemini and GEMINI_MODEL=gemini-3.5-flash-lite. Keep the key in the ignored file or a backend secret store. The example contains no credentials. Other providers and settings still use process environment variables.

The shared backend/mentor.py adapter uses fixed-host HTTPS with an x-goog-api-key header, six-second inventory and 35-second generation socket timeouts and bounded response parsing. The model receives role-separated turns and a system instruction. The UI shows only a completed visible answer. Quota errors return HTTP 429. Missing, blocked or interrupted responses keep local tools available. The original ATS rubric and quiz grades remain independent of model output. The question panels and Support display a free-tier data-use reminder. Do not submit private or confidential material. Google may use free-tier inputs and outputs to improve its products. See [Google pricing and data use](https://ai.google.dev/gemini-api/docs/pricing).

For an existing local Ollama installation, start the Ollama application or run `ollama serve` in another terminal if it is stopped. Confirm that a suitable model is already present. No download is performed.

```powershell
ollama list
$env:AI_PROVIDER = "ollama"
$env:OLLAMA_HOSTNAME = "127.0.0.1"
$env:AI_MODEL = Read-Host "Exact model name and tag from ollama list"
python backend/mentor.py
python backend/app.py
```

For a private container network, use the service hostname ollama or host.docker.internal if reachable on port 11434. Do not expose Ollama publicly. Keep secrets outside the client. For approved OpenAI usage, inject AI_KEY or OPENAI_API_KEY through backend secret management, set AI_PROVIDER to openai and AI_MODEL to an account-supported Chat Completions model that accepts max_completion_tokens. Restart the server after environment changes. Generation may incur charges.

The authenticated /api/mentor/health endpoint checks model visibility without submitting a student prompt. Ollama checks /api/tags and OpenAI checks the configured model endpoint. Check timeouts are four and five seconds respectively. Generation timeouts are 35 and 25 seconds. The diagnostics command prints a failure category without credentials. Recheck in CareerDNA Support after fixing connectivity. Model visibility cannot guarantee inference or sufficient credits.

Run python backend/mentor.py --generate from frontend using the server environment to test a real completion after configuring an authorized provider. The command sends one generic educational question, bypasses application quota counters and reports response length. A hosted provider may bill this request. Resume Flask from that environment. Neither a successful inventory lookup nor fixture tests establish real inference quality.

## Verification and remaining checks

Live Chrome testing used an isolated SQLite file, synthetic PDF and fixture opportunities. Twelve Gemini requests returned successful answers through the authenticated application route, covering résumé and ATS guidance, career assessment, roadmap, graded quiz review, demand sample, application guidance, email, cover letter, interview question, interview feedback, student question and follow-up. Checks verified response presence and topic signals. They cannot guarantee factual correctness. The compiled assets, public assets and frontend source were checked for credential leakage.

backend/test_mentor.py checks bounded conversation roles and invalid payloads. backend/test_skills.py checks ATS evidence and false positives. browser.mjs exercises the simulated provider for résumé, assessment, roadmap, quiz review, four tools, question generation and solver follow-ups. It also checks listing search, unavailable current information and cached listing records.

Local staging passed runtime file, migration, asset, readiness, restart, backup and restore checks.

Lint and production build passed. Inventory and all 1,024 original answer combinations, 74 canonical skills and aliases, recommendations, career logic, private path protection and 33 Python tests passed. Chrome covered eight screens at 1440, 1024, 768 and 375 pixels, keyboard navigation, automated accessibility checks, authentication, replacement and deletion, quizzes, charts, opportunities and four tools. The harness uses generated PDFs, fixture listings, a temporary database, a mock provider and a test mailbox.

No local model was downloaded. Real mailbox delivery, full manual accessibility review and public deployment remain unverified. Previous external link results follow. Availability can change.

Of 59 external HEAD probes, 41 succeeded. Sixteen returned HTTP 403 across Devfolio, Devpost, Git, AICTE, MLH, NumPy, PyTorch, IBM SkillsBuild, Spring, Wellfound, freeCodeCamp, HackerRank, Indeed, SIH and W3Schools. LinkedIn returned 429 and Naukri timed out. These results leave 18 destinations unverified. Check them interactively before public release.
