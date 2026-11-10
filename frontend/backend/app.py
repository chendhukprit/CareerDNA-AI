from flask import Flask, jsonify, request
from flask_cors import CORS
from pypdf import PdfReader
import os

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER

SKILLS = [
    "Python", "Java", "C", "C++", "SQL", "HTML", "CSS",
    "JavaScript", "React", "Flask", "Django",
    "Machine Learning", "Artificial Intelligence",
    "Generative AI", "Data Science", "Pandas", "NumPy",
    "Matplotlib", "Git", "GitHub", "MongoDB", "MySQL",
    "OOP", "Data Structures", "Power BI", "AWS", "Docker"
]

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


@app.route("/")
def home():
    return jsonify({
        "status": "success",
        "message": "CareerDNA AI Backend is running!"
    })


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

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({
            "status": "error",
            "message": "Please upload a PDF file"
        }), 400

    file_path = os.path.join(
        app.config["UPLOAD_FOLDER"],
        file.filename
    )

    file.save(file_path)

    try:
        reader = PdfReader(file_path)

        extracted_text = ""

        for page in reader.pages:
            text = page.extract_text()

            if text:
                extracted_text += text + "\n"

        text_lower = extracted_text.lower()

        detected_skills = []

        for skill in SKILLS:
            if skill.lower() in text_lower:
                detected_skills.append(skill)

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
            if skill.lower() not in text_lower:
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
            "skills": detected_skills,
            "skill_count": len(detected_skills),
            "resume_score": resume_score,
            "skill_gap": skill_gap,
            "career_recommendation": career,
            "learning_roadmap": roadmap
        })

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": "Resume analysis failed",
            "error": str(e)
        }), 500


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )