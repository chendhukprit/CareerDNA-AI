import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from state_validation import validate_state
from contextlib import closing
from pathlib import Path
from flask import Blueprint, abort, current_app, g, jsonify, request
from werkzeug.security import generate_password_hash, check_password_hash

api = Blueprint("api", __name__, url_prefix="/api")
TTL = 86400 * 7


def setup(app):
    app.config.update(DATABASE=os.getenv("DATABASE_PATH", str(Path(__file__).with_name("career.sqlite"))),
                      MAX_CONTENT_LENGTH=5*1024**2 + 32*1024, SECURE=os.getenv("HTTPS_ONLY") == "1")
    with closing(sqlite3.connect(app.config["DATABASE"])) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        for number in range(version + 1, 5):
            migration = Path(__file__).with_name(f"{number:03}.sql").read_text()
            db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
    app.register_blueprint(api)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def limit(key, count, seconds):
    now = int(time.time())
    with g.db:
        g.db.execute("DELETE FROM limits WHERE expires<=?", (now,))
        n = g.db.execute("SELECT COUNT(*) FROM limits WHERE k=?", (key,)).fetchone()[0]
        if n >= count:
            abort(429, "Too many requests. Please wait before retrying.")
        g.db.execute("INSERT INTO limits VALUES (?,?)", (key, now+seconds))


@api.before_app_request
def protect():
    if request.endpoint in ("home", "ready") or not request.path.startswith("/api/"):
        return
    if request.method != "GET" and request.headers.get("X-Career") != "1":
        abort(403)
    g.db = sqlite3.connect(current_app.config["DATABASE"])
    g.db.execute("PRAGMA foreign_keys=ON")
    g.db.row_factory = sqlite3.Row
    if request.endpoint in ("api.login", "api.register", "api.recover", "api.reset"):
        limit(digest(request.remote_addr or "local"), 20, 300)
        return
    g.token = digest(request.cookies.get("career", ""))
    g.user = g.db.execute("SELECT users.* FROM sessions JOIN users ON users.id=sessions.uid WHERE token=? AND expires>?",
                          (g.token, time.time())).fetchone()
    if not g.user:
        abort(401, "Please sign in again.")
    if request.method != "GET":
        limit(str(g.user["id"]), 100, 60)


@api.teardown_app_request
def close(error):
    if "db" in g:
        g.db.close()


@api.after_app_request
def headers(response):
    response.headers.update({"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                             "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
                             "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'"})
    return response


def body():
    data = request.get_json()
    if not isinstance(data, dict) or len(json.dumps(data)) > 300000:
        abort(400)
    return data


def credentials():
    data = body()
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or len(email)>254 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        abort(400, "Enter a valid email address.")
    if not isinstance(password, str) or not 12 <= len(password) <= 128:
        abort(400, "Use 12 to 128 characters for your password.")
    return email.lower(), password


def snapshot(user):
    from mentor import provider
    label = provider()
    state=json.loads(user["state"])
    checks={row["skill"]:json.loads(row["result"]) for row in g.db.execute("SELECT skill,result FROM skill_checks WHERE uid=?", (user["id"],))}
    if checks:
        state["checks"]=checks
    return jsonify(state=state, version=user["version"],
                   ai=bool(label), provider=label)


def issue(user):
    token = secrets.token_urlsafe(32)
    with g.db:
        g.db.execute("DELETE FROM sessions WHERE expires<=? OR token=?", (time.time(), digest(request.cookies.get("career",""))))
        g.db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(token), user["id"], time.time()+TTL))
    result = snapshot(user)
    result.set_cookie("career", token, httponly=True, secure=current_app.config["SECURE"], samesite="Lax", max_age=TTL)
    return result


@api.post("/register")
def register():
    email, password = credentials()
    name = body().get("name")
    if not isinstance(name,str) or not 0<len(name.strip())<=80:
        abort(400,"Enter your name.")
    try:
        with g.db:
            g.db.execute("INSERT INTO users(email,password,state) VALUES(?,?,?)",
                         (email,generate_password_hash(password),json.dumps({"profile":{"Name":name.strip()}})))
    except sqlite3.IntegrityError:
        abort(409,"Unable to register this address. Try signing in.")
    return issue(g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone())


@api.post("/login")
def login():
    email,password=credentials()
    user=g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not user or not check_password_hash(user["password"],password):
        abort(401,"Email or password incorrect.")
    return issue(user)


@api.post("/logout")
def logout():
    with g.db:
        g.db.execute("DELETE FROM sessions WHERE token=?", (g.token,))
    response=jsonify(ok=True)
    response.delete_cookie("career")
    return response


@api.route("/me",methods=["GET","PUT","DELETE"])
def me():
    if request.method=="GET":
        return snapshot(g.user)
    if request.method=="DELETE":
        password=body().get("password")
        if not isinstance(password,str) or not check_password_hash(g.user["password"],password):
            abort(403,"Incorrect password.")
        with g.db:
            g.db.execute("DELETE FROM users WHERE id=?", (g.user["id"],))
        return logout()
    payload = body()
    state = payload.get("state")
    validate_state(state)
    state.pop("checks",None)
    if not isinstance(payload.get("version"), str):
        abort(400)
    version=secrets.token_hex(16)
    with g.db:
        updated=g.db.execute("UPDATE users SET state=?,version=? WHERE id=? AND version=?",
                             (json.dumps(state),version,g.user["id"],payload["version"]))
        if not updated.rowcount:
            abort(409,"Your account or data changed in another tab. Reload before editing.")
    return jsonify(version=version)
