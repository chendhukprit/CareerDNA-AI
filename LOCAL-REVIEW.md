# CareerDNA AI local review

The site runs at http://localhost:5030. It uses the original local SQLite database. All three original accounts and saved state were preserved. The test suite used isolated, fictional accounts.

## What changed

The previous general score used ten mostly yes-or-no signals. A mention of a heading could earn an entire category. The implementation had no fixed score of 90. The new text rubric uses smaller subchecks and explains the points lost. Re-upload old resumes to recompute their score. Scores describe this application's rubric. They cannot predict selection by any employer.

|General score category|Maximum|
|---|---:|
|Readability and parsing|15|
|Text structure|10|
|Essential sections|10|
|Skills and keyword evidence|20|
|Experience, coursework and projects|15|
|Measurable achievements|15|
|Education and certifications|5|
|Grammar and content signals|5|
|Contact details|5|

The score requires at least 35 words and 20 distinct words. Skill repetition, repeated lines, vague phrases and unsupported skill lists can cost points. Project statements count for freshers. Visual design, skill proficiency, full grammar, truth of claims and original machine readability of a scan cannot be inferred. A score of 100 only means all measured checks passed.

Job scoring combines 40% of the general result, 45% for the fraction of recognized job skills found and 15% for the fraction evidenced in action statements. The app rounds once. No recognized job skills means no job score. Required and optional terms have equal weight. Review seniority, experience, education and other requirements manually. Gemini offers optional suggestions. It does not assign the scores.

## Reproducible scoring test

Run python backend/check_scores.py from frontend. The fictional vacancy requests Python, SQL, Git and Docker. The same input was scored twice in both functions.

|Fictional example|General|Job|
|---|---:|---:|
|Vague|59|24|
|Repeated keywords|52|32|
|Coursework|77|61|
|Web|84|34|
|Analyst|88|50|
|Intern|99|81|
|Operations|79|58|
|Designer|82|33|
|Testing|94|53|
|Capstone|100|100|

## Upload checks

Synthetic documents were submitted through Flask in a temporary account database. These timings include worker startup. Peak working set is for the Windows reader process only.

|Format|General score|Seconds|Peak MiB|
|---|---:|---:|---:|
|Searchable PDF|74|1.21|27.3|
|Scan without selectable text|74|3.58|74.2|
|Image PDF|74|3.34|74.1|
|Mixed PDF|76|4.37|74.2|
|JPG|74|1.99|48.4|
|JPEG|74|2.05|48.5|
|PNG|74|2.40|58.0|
|DOCX|74|0.48|15.8|

All eight matched the expected text after normalizing whitespace. Python, SQL and Git were found in all eight. The mixed PDF also included JavaScript, Kubernetes and Docker. These clean samples cannot establish accuracy on real photographs or difficult scans. Unsupported type, corrupt PDF and oversized file returned 400, 422 and 413 respectively.

## Authentication

Registration creates a password-protected account immediately. Email format is validated and duplicates are rejected. The system makes no claim of email ownership. OTP and password recovery routes are disabled. Passwords use Werkzeug scrypt, with an eight-character minimum and common-password checks. Sessions use HttpOnly, SameSite cookies, with Secure enabled under HTTPS in Docker. Logout revokes the session on the server.

## Checks and release limits

- 52 backend tests and five Node test files passed. Lint, Vite production build and dependency consistency passed.
- Chrome covered all eight modules at widths 1440, 1024, 768 and 375. Browser tests covered an eight-character password, mismatched confirmation, logout, failed login, successful login and all eight modules. Browser AI responses used test fixtures.
- A separate real Gemini request with fictional skill and score data returned HTTP 200 in 10.20 seconds. No user PDF was sent.
- SQLite migration, backup, restore, restart and Docker runtime file selection passed. The Docker engine was unavailable. No actual Linux image build, Render 512 MB / 0.1 CPU load test, external PostgreSQL connection or live data transfer was performed.
- Added email-validator and psycopg with binary wheels. OCR uses Pillow, pypdfium2, tesserocr and the English Tesseract data. No hosted resources were created.
- Preserve existing data before any release. PostgreSQL uses a different store from SQLite. Read [RENDER.md](RENDER.md) for dependencies and approval steps.

## Local change inventory

- Dockerfile
- LOCAL-REVIEW.md
- README.md
- RENDER.md
- frontend/backend/.env.example
- frontend/backend/005.sql
- frontend/backend/accounts.py
- frontend/backend/app.py
- frontend/backend/browser_test.py
- frontend/backend/check_deployment.py
- frontend/backend/check_scores.py
- frontend/backend/database_copy.py
- frontend/backend/pdf_worker.py
- frontend/backend/recovery.py
- frontend/backend/requirements.txt
- frontend/backend/setup_ocr.py
- frontend/backend/skills.py
- frontend/backend/sources.py
- frontend/backend/state_validation.py
- frontend/backend/storage.py
- frontend/backend/test_accounts.py
- frontend/backend/test_database_copy.py
- frontend/backend/test_live.py
- frontend/backend/test_mentor.py
- frontend/backend/test_opportunities.py
- frontend/backend/test_otp.py
- frontend/backend/test_pdf.py
- frontend/backend/test_resume_formats.py
- frontend/backend/test_skills.py
- frontend/backend/test_smtp.py
- frontend/backend/test_verification.py
- frontend/backend/testbase.py
- frontend/backend/verification.py
- frontend/browser.mjs
- frontend/src/Core.jsx
- frontend/src/GuidanceAI.jsx
- frontend/src/Identity.jsx
- frontend/src/JobReview.jsx
- frontend/src/ResumeAnalyzer.jsx
- frontend/src/Roadmap.jsx
- frontend/src/RoleSummary.jsx
- frontend/src/Support.jsx
- frontend/src/Tools.jsx
- frontend/src/Workspace.jsx
- frontend/src/application.js
- frontend/src/coaching.js
- frontend/src/index.css
- frontend/src/logic.js
