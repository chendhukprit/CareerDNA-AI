from flask import Flask, jsonify, request
from accounts import setup
import mentor, sources, verification
from skills import evidence, sections, compatibility
from werkzeug.exceptions import HTTPException
import threading
import subprocess
import sys
import os
import sqlite3
import storage
from contextlib import closing
from pathlib import Path

app = Flask(__name__, static_folder="../dist", static_url_path="")
setup(app)


@app.get("/api/ready")
def ready():
    if not (Path(app.static_folder) / "index.html").is_file():
        return jsonify(ready=False), 503
    try:
        uri = Path(app.config["DATABASE"]).resolve().as_uri() + "?mode=rw"
        with closing(sqlite3.connect(uri, uri=True, timeout=1)) as db:
            db.execute("BEGIN IMMEDIATE")
            for table in ("users", "sessions", "limits", "password_resets", "feed_cache", "skill_checks", "quiz_attempts"):
                db.execute(f"SELECT 1 FROM {table} LIMIT 0")
            db.rollback()
        if app.config.get("ACCOUNT_URL"):
            with closing(storage.connect(app.config)) as accounts:
                accounts.execute("SELECT verified FROM users LIMIT 0")
    except Exception:
        return jsonify(ready=False), 503
    return jsonify(ready=True)


@app.errorhandler(HTTPException)
def error(exc):
    if exc.code == 413 and request.endpoint == "upload_resume":
        return jsonify(message="Resume exceeds 5 MiB. Compress it or reduce the image size and retry."), 413
    return jsonify(message=exc.description), exc.code


REQUIRED_SKILLS = [
    "Python", "SQL", "Data Structures", "Git",
    "Machine Learning", "Generative AI", "React", "Docker"
]

LEARNING_ROADMAP = {
    "Python": "Practice Python fundamentals, functions, OOP and problem solving.",
    "SQL": "Learn SQL queries, joins, subqueries, grouping and database concepts.",
    "Data Structures": "Learn arrays, strings, linked lists, stacks, queues, trees and basic algorithms.",
    "Git": "Learn Git commands, branching, commits and GitHub workflow.",
    "Machine Learning": "Learn supervised learning, regression, classification and model evaluation.",
    "Generative AI": "Learn LLMs, prompt engineering, embeddings, RAG and AI application development.",
    "React": "Learn components, props, state, hooks and API integration.",
    "Docker": "Learn containers, Dockerfiles, images and basic deployment."
}


def get_career_recommendation(skills):
    skill_set = {skill.lower() for skill in skills}

    if "machine learning" in skill_set or "artificial intelligence" in skill_set:
        return "AI / Machine Learning Developer"

    if "react" in skill_set and "javascript" in skill_set:
        return "Frontend Developer"

    if "sql" in skill_set and "power bi" in skill_set:
        return "Data Analyst"

    if "python" in skill_set and "sql" in skill_set:
        return "Python / Software Developer"

    if "aws" in skill_set or "docker" in skill_set:
        return "Cloud / DevOps Engineer"

    return "Software Developer"


@app.route("/api/health")
def home():
    return jsonify({
        "status": "success",
        "message": "CareerDNA AI Backend is running!"
    })


# Docker runs one threaded Gunicorn worker. Bound peak memory across uploads.
reader_slot = threading.BoundedSemaphore(1)


@app.route("/api/upload-resume", methods=["POST"])
def upload_resume():

    if "resume" not in request.files:
        return jsonify({
            "status": "error",
            "message": "No resume file uploaded"
        }), 400

    file = request.files["resume"]

    if file.filename == "":
        return jsonify({
            "status": "error",
            "message": "No file selected"
        }), 400

    kind = Path(file.filename).suffix[1:].lower()
    if kind not in ("pdf", "png", "jpg", "jpeg", "docx"):
        return jsonify(message="Choose a PDF, JPG, JPEG, PNG or DOCX file."), 400
    if len(file.filename) > 255:
        return jsonify(message="Shorten the filename and try again."), 400
    size = file.seek(0, os.SEEK_END)
    if not size or size > 5 * 1024**2:
        return jsonify(message="Choose a non-empty resume up to 5 MiB."), 413
    file.seek(0)
    if kind == "pdf" and file.read(5) != b"%PDF-":
        return jsonify(message="Invalid PDF header. Export a new PDF."), 400
    file.seek(0)
    if not reader_slot.acquire(blocking=False):
        return jsonify(message="Another resume is being read. Try again in a moment."), 429
    try:
        try:
            worker = subprocess.run(
                [sys.executable, "-I", str(Path(__file__).with_name("pdf_worker.py")), kind],
                input=file.read(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                timeout=35, env={k: os.environ[k] for k in ("SystemRoot", "WINDIR", "TEMP", "TMP")
                                 if k in os.environ},
            )
        finally:
            file.close()
            reader_slot.release()
        if worker.returncode == 10:
            return jsonify(message="Use an unlocked PDF with at most 15 pages."), 400
        if worker.returncode == 11 or worker.returncode < 0:
            return jsonify(message="Document too complex. Reduce the number of pages or resize images below 16 megapixels."), 422
        if worker.returncode == 12:
            return jsonify(message="The offline scan reader is unavailable. Try a searchable PDF or text DOCX."), 503
        if worker.returncode == 13:
            return jsonify(message="No readable text found. Try a sharper, upright image with good lighting or export a searchable document."), 422
        if worker.returncode not in (0, 20, 21):
            return jsonify(message="Could not open this file. Check its format or export a fresh, unlocked copy."), 422
        extracted_text = worker.stdout.decode("utf-8")
        text_lower = extracted_text.lower()

        proof = evidence(extracted_text)
        detected_skills = list(proof)

        skill_score = min(len(detected_skills) * 5, 60)

        project_score = 15 if "project" in text_lower else 0

        certification_score = (
            10 if "certificate" in text_lower
            or "certification" in text_lower else 0
        )

        education_score = (
            10 if "education" in text_lower
            or "b.tech" in text_lower else 0
        )

        experience_score = (
            5 if "internship" in text_lower
            or "experience" in text_lower else 0
        )

        resume_score = min(
            skill_score +
            project_score +
            certification_score +
            education_score +
            experience_score,
            100
        )

        skill_gap = []

        for skill in REQUIRED_SKILLS:
            if skill not in detected_skills:
                skill_gap.append(skill)

        career = get_career_recommendation(detected_skills)

        roadmap = []

        for skill in skill_gap:
            if skill in LEARNING_ROADMAP:
                roadmap.append({
                    "skill": skill,
                    "recommendation": LEARNING_ROADMAP[skill]
                })

        return jsonify({
            "status": "success",
            "filename": file.filename,
            "ocr": worker.returncode in (20, 21), "partial_scan": worker.returncode == 21,
            "skills": detected_skills,
            "skill_count": len(detected_skills),
            "ats": compatibility(extracted_text, detected_skills, worker.returncode in (20,21), worker.returncode == 21),
            "evidence": proof, "sections": sections(extracted_text),
            "preview": extracted_text[:12000], "truncated": len(extracted_text)>12000,
            "section_mentions": {"projects": bool(project_score), "certificates": bool(certification_score),
                                 "education": bool(education_score), "experience": bool(experience_score)},
            "resume_score": resume_score,
            "skill_gap": skill_gap,
            "career_recommendation": career,
            "learning_roadmap": roadmap
        })

    except subprocess.TimeoutExpired:
        return jsonify(message="Reading took too long. Export a simpler text-based PDF and retry."), 422
    except OSError:
        return jsonify(message="Résumé analysis is temporarily unavailable. Try again shortly."), 503
    except Exception:
        return jsonify(message="Could not read PDF. Check the file and try again."), 422


@app.route("/")
def index():
    return app.send_static_file("index.html") if os.path.isfile(os.path.join(app.static_folder,"index.html")) else home()


if __name__ == "__main__":
    import live
    live.start(app)
    app.run(host="127.0.0.1", port=5000)
