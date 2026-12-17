# CareerDNA AI 2.0 implementation record

Checkpoint checkpoint-careerdna-v1 points to 1f9e1b9. The working tree was clean before development. The original reports and six diagrams are unchanged. The user subsequently requested deletion of all six uploaded PDFs. The working tree has been cleared. Older Git objects, including the checkpoint, still contain them. No history rewrite, remote push, paid service or deployment was performed.

## Initial phase results

| Phase | Work and evidence | Remaining work or next dependency |
| --- | --- | --- |
| 1 · Protection | documentation/inventory.json and frontend/baseline.mjs preserve question text, options, links and all 1,024 outcomes. Synthetic PDF extraction passed before edits. Flask was offline initially. | Keep running baseline after edits. Each answer awards one point in display order, Technical, Analytical, Creative, Communication. First maximum wins ties. |
| 2 · UI and access | Workspace.jsx and workspace.css integrate App.jsx, ResumeAnalyzer.jsx, responsive navigation and profile onboarding. Repaired an incomplete unused pages/assessment.jsx. | Improve dark styling in legacy cards and add full keyboard and assistive technology review. |
| 3 · Storage | accounts.py, recovery.py and migrations 001–002 implement SQLite accounts, versioned JSON, hashed credentials and revocable sessions. Vite blocks backend paths. | Configure SMTP for live recovery. No Google OAuth. Browser data from v1 stays separate to prevent accidental disclosure. |
| 4 · Opportunities | Discovery.jsx and sources.py provide directories and cached, deduplicated operator imports. Browser fixtures and filter tests passed. | Supply authorized exports. No live third-party feed or automatic source verification. |
| 5 · Intelligence | logic.js and Tools.jsx compare skills, check user-entered criteria and calculate dated sample shares. Trend chart rendering passed. | Match ranking uses keywords only. More ranking factors, formal evidence quality thresholds and proficiency comparisons remain open. |
| 6 · Development | Role plans, weekly checklists, job-description topics, searchable resources and four additional catalogues. app.py processes PDFs without saving files. | Exercise detail varies by topic. No OCR. Provider availability and course details require review. |
| 7 · AI | mentor.py and Tools.jsx connect configurable OpenAI coaching, interviews, profile drafts and communication. Mocked provider success, timeout, missing key and interview flow tested. | Supply AI_KEY and AI_MODEL for live evaluation. No external account modification, autonomous retrieval or voice integration. |
| 8 · Management | Tracker, deadlines, board, manual status, risk rules and dismissal controls added. Browser persistence and risk logic passed. | No independent recruiter identity checks or external status synchronization. |
| 9 · Verification | Seven backend tests, baseline, logic tests, four Vite access checks, lint, build and Chrome navigation across 19 pages at 375 and 1280 px passed. Latest build took 4.06 seconds locally. Main JS 86.18 kB gzip. | Chrome tests cover selected flows and horizontal overflow. No comprehensive accessibility, load, penetration or cross-browser audit. |
| 10 · Documentation | README.md, documentation/architecture.md, requirements.txt, .env.example, Dockerfile and render.yaml added. | Docker unavailable locally. Verify container, disk permissions, backup and restore, email and AI in private staging before release. |

See the latest verification below for the subsequent work.

## December 16, 2026 · Live updates and interface revision

This revision supersedes the earlier directory-only limitation. Six public Ashby employer boards, two publisher RSS feeds and five GitHub releases endpoints are now scheduled through backend/live.py. The default interval is six hours while the server runs. Migration 003 stores the last successful payload for each source separately. Operator exports and original directories remain supported. Details and limits are in documentation/architecture.md.

The isolated network check successfully read all 13 sources. The snapshot contained 437 listings including 11 internships and 25 articles or releases. Counts vary. No listing fixtures or hard-coded counts appear in the product. Public data is international and limited to the configured sources. Naukri could not be independently checked using the browsing service.

The interface now has 20 modules including Daily Insights, in-app alerts, a shared type and color system, keyboard shortcuts and light and dark modes. The roadmap uses assessment results, goals, interests and résumé terms. Résumé section checks run locally on the Flask server. AI feedback requires explicit submission to the configured provider.

Chrome passed at 375, 768, 1024 and 1440 px. Tested navigation, layout overflow, registration, account persistence, assessment, PDF analysis, training, tracking, certificate saving, notifications, insights, charts, search, mocked mentor and interviews, and sign-out. The selected automated axe-core WCAG checks passed in the tested states. Manual assistive technology review, other browsers, container deployment and live AI and SMTP tests remain outstanding. Ten Python tests, 1,024 assessment combinations, JavaScript logic tests, lint and production build passed. The build took 3.10 seconds locally with a 90.35 kB gzip main script.

No deployment, purchase, public push or Git history rewrite was performed.

## December 16, 2026 · Recommendations and save validation

Dashboard recommendations and Matchmaker now share a transparent ranking based on skills, career goals, location, employment preference, interests and completed practice. The weights are heuristic and documented in documentation/architecture.md. Skill coverage remains a separate measure. Internship notifications select the relevant posting, and application reminders open the corresponding editable record. The backend rejects malformed student records before overwriting saved state.

Chrome and Edge passed navigation, accessibility scans and the expanded workflow checks for all 20 pages across four widths. The workflow checks include opening alerts, inspecting ranking reasons, dismissing, restoring and saving a listing. The Edge run included the final backend validation. Eleven Python tests, all 1,024 assessment combinations, career logic, recommendation tests, lint and production build passed. The six PDF deletions remain intact.

AI and SMTP credentials were absent. Their live behavior, Docker deployment, manual screen-reader review and non-Chromium browser coverage remain unverified.

## December 16, 2026 · Consistent skills and Firefox verification

The PDF parser, live employer feed and job description tool now share 59 canonical skill names and aliases. Students can exclude and restore detected terms. Saved exclusions affect matching and mentor context without altering the original score or separately entered profile skills. A fresh upload is needed to expand an older analysis. The original private PDFs remain deleted.

Fifteen backend tests passed, including synthetic PDF extraction, encrypted and empty documents, page limits, alias recognition and invalid exclusions. The shared cases passed in JavaScript and Python. All 1,024 assessment outcomes, career logic, recommendation ranking, Vite file restrictions, lint and production build passed. Chrome and Firefox passed all 20 modules at 375, 768, 1024 and 1440 px with the selected automated accessibility checks. The Firefox run required a retry outside the sandbox after the first headless launch timed out. The local Firefox installation is excluded from Git and Docker. Edge was verified before this revision.

Remaining external checks include real AI and SMTP delivery with approved credentials, container staging and manual assistive technology testing. No paid service or deployment was used.

## December 16, 2026 · AI context and account recovery

The mentor now retains recent questions during the current conversation. Students can review the destination, opt out of automatic profile sharing and clear previous messages. OpenAI remains the default. An optional Ollama connector uses a fixed loopback endpoint with no cloud fallback. No model was installed. Recovery retains the email address across steps, supports requesting a replacement code and distinguishes confirmation messages from errors.

All 18 backend tests passed. A temporary HTTP server verified the local connector and redirect handling. Chrome passed 20 modules at four widths, including mentor follow-ups, opt-out, invalid reset code, successful reset and sign-in. The browser used a mock AI response and temporary test mailbox. The assessment inventory, 1,024 scoring outcomes, skill and recommendation tests, lint and production build passed. Firefox and Edge were verified on prior revisions. Live inference and SMTP delivery remain unverified because no model or provider credentials were available.

## December 16, 2026 - Encrypted recovery and deployment checks

Recovery supports implicit TLS and mandatory STARTTLS. A temporary local SMTP server tested both modes, single-use reset codes and refusal to authenticate without TLS. The Render blueprint now checks /api/ready for the built index and database availability. The local deployment check staged the runtime files listed in the Dockerfile and verified static assets, migrations, secure cookies and sign-in across process restarts.

The production build and all 20 backend tests passed. Edge passed 20 pages at four widths including automated accessibility scans. External inbox delivery, live AI inference, a Docker staging run and manual assistive technology testing remain open. No deployment or external email was sent.

## December 16, 2026 - Database recovery

Added a manual SQLite backup and restore command with integrity checks and overwrite protection. Restore clears sessions and reset codes only in the recovered file. The README covers storage, recovery and rollback. All 23 backend tests passed, including an online snapshot with an uncommitted write. The staged runtime check ran both commands and signed in against the restored database. Only temporary test accounts were used. No live backup or hosting changes were made.

## December 16, 2026 - Resume upload reliability

Failed replacements preserve the previous analysis and skill selections. The PDF parser runs in a separate process with time and text limits. Linux adds CPU and memory limits, pending Linux verification. The 5 MiB file limit accounts for multipart overhead.

All 25 backend tests passed without resource warnings, including the size boundary, timeout and parser error cases. Chrome passed 20 pages at four widths, including failed replacement recovery. Lint, production build and staged runtime checks passed. Tests used synthetic documents.

## December 16, 2026 - Keyboard navigation

Module search supports Ctrl+K or Command+K, arrow keys, Enter and Escape. The mobile navigation dialog keeps Tab and Shift+Tab inside the menu and releases focus before activating search. Chrome passed 20 pages at 1440, 1024, 768 and 375 pixels. The suite now checks focus movement and scans the open mobile menu and search options with axe. Lint and production build passed. Manual screen reader testing remains open.

## December 16, 2026 - Nine-section redesign

The simplified workspace supersedes the previous navigation. See PROJECT_HANDOVER.md for the checkpoint, current features, test coverage, AI activation and limitations. All nine pages passed Chrome checks at four widths. The original inventory and 1,024 outcomes, lint, build, skill and recommendation checks, 27 backend tests and staged restart and recovery checks passed.


## 16 December 2026 · Eight sections

Integrated the roadmap, account-scoped skill checks, revised résumé review, market evidence and five support tools. See [handover](PROJECT_HANDOVER.md) for the checkpoint, test coverage and remaining external checks.
