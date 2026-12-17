"""Validate the student workspace before replacing the last saved snapshot."""
from urllib.parse import urlsplit

from flask import abort


def strings(values):
    return isinstance(values, list) and all(isinstance(v, str) for v in values)


def record(value):
    return isinstance(value, dict) and all(isinstance(v, str) for v in value.values())


def link(value):
    if not value:
        return True
    try:
        url = urlsplit(value)
        return (url.scheme == "https" and bool(url.hostname) and url.username is None
                and "\\" not in value and not any(c.isspace() for c in value))
    except ValueError:
        return False


def validate_state(state):
    if not isinstance(state, dict) or not record(state.get("profile")):
        abort(400, "Invalid profile fields.")
    if not state["profile"].get("Name", "").strip():
        abort(400, "Enter your name before saving.")
    for key in ("done", "dismissed", "history"):
        if not strings(state.get(key, [])):
            abort(400, "Invalid saved activity.")
    extra = state.get("extra", {})
    if not isinstance(extra, dict) or not all(strings(v) for v in extra.values()):
        abort(400, "Invalid training topics.")
    for key, title, url in (("applications", "Title", "Link"), ("completed", "name", "url")):
        rows = state.get(key, [])
        if not isinstance(rows, list):
            abort(400, "Invalid saved records.")
        for row in rows:
            if not record(row) or not row.get(title, "").strip() or not link(row.get(url)):
                abort(400, "Check the saved title and HTTPS link.")
    assessment = state.get("assessment")
    if assessment is not None:
        if not isinstance(assessment, dict) or not isinstance(assessment.get("career"), str):
            abort(400, "Invalid assessment result.")
        scores = assessment.get("scores")
        if (not isinstance(scores, dict)
                or set(scores) != {"technical", "analytical", "creative", "communication"}
                or any(type(v) is not int or v < 0 for v in scores.values())
                or sum(scores.values()) != 5):
            abort(400, "Invalid assessment totals.")
    resume = state.get("resume")
    if resume is None:
        return
    if (not isinstance(resume, dict) or not strings(resume.get("skills"))
            or not strings(resume.get("skill_gap"))
            or not isinstance(resume.get("learning_roadmap"), list)
            or not all(record(item) for item in resume["learning_roadmap"])
            or type(resume.get("resume_score")) is not int
            or not 0 <= resume["resume_score"] <= 100
            or not isinstance(resume.get("career_recommendation"), str)
            or not isinstance(resume.get("filename"), str)):
        abort(400, "Invalid resume analysis.")
    for field in ("preview", "truncated", "sections", "evidence", "text"):
        resume.pop(field, None)
    if (not strings(resume.get("detected", [])) or not isinstance(resume.get("uploaded",""),str)
            or len(resume["filename"])>255):
        abort(400, "Invalid resume details")
    if not isinstance(resume.get("excerpt",""),str) or len(resume.get("excerpt",""))>12000:
        abort(400, "Invalid preview.")
    ats = resume.get("ats")
    if ats is not None:
        if not isinstance(ats,dict) or not isinstance(ats.get("rows"),list) or len(ats["rows"]) not in (9,10):
            abort(400, "Invalid ATS details.")
        if not strings(ats.get("applied", [])):
            abort(400, "Invalid skill evidence.")
        for row in ats["rows"]:
            if (not isinstance(row,dict) or not isinstance(row.get("label"),str)
                or not isinstance(row.get("advice"),str) or type(row.get("possible")) is not int
                or type(row.get("points")) is not int or not 0<=row["points"]<=row["possible"]):
                abort(400, "Invalid ATS factor.")
        if sum(row["possible"] for row in ats["rows"])!=100 or sum(row["points"] for row in ats["rows"])!=ats.get("score"):
            abort(400, "Invalid ATS total.")
    excluded = resume.get("excluded", [])
    if not strings(excluded) or not set(excluded).issubset(resume["skills"]):
        abort(400, "Review your selected resume skills.")
    mentions = resume.get("section_mentions", {})
    if not isinstance(mentions, dict) or not all(type(v) is bool for v in mentions.values()):
        abort(400, "Invalid resume sections.")
