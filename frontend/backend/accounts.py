from pathlib import Path
import hashlib
import json
import os
import re
import secrets
import storage
from email_validator import validate_email, EmailNotValidError
import time
from state_validation import validate_state
from flask import Blueprint, abort, current_app, g, jsonify, request
from werkzeug.security import generate_password_hash, check_password_hash

api = Blueprint("api", __name__, url_prefix="/api")
TTL = 86400 * 7


def setup(app):
    app.config.update(DATABASE=os.getenv("DATABASE_PATH", str(Path(__file__).with_name("career.sqlite"))),
                      MAX_CONTENT_LENGTH=5*1024**2 + 32*1024, SECURE=os.getenv("HTTPS_ONLY") == "1")
    storage.setup_db(app)
    app.register_blueprint(api)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def limit(key, count, seconds):
    now = int(time.time())
    with g.db:
        storage.serialize(g.db, key)
        g.db.execute("DELETE FROM limits WHERE expires<=?", (now,))
        n = g.db.execute("SELECT COUNT(*) AS n FROM limits WHERE k=?", (key,)).fetchone()["n"]
        if n >= count:
            abort(429, "Too many requests. Please wait before retrying.")
        g.db.execute("INSERT INTO limits VALUES (?,?)", (key, now+seconds))


@api.before_app_request
def protect():
    if request.endpoint in ("home", "ready") or not request.path.startswith("/api/"):
        return
    if request.method != "GET" and (request.headers.get("X-Career") != "1" or request.headers.get("Sec-Fetch-Site") == "cross-site"):
        abort(403)
    g.db = storage.connect(current_app.config)
    if request.endpoint in ("api.login", "api.register"):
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


def address():
    value = body().get("email")
    if isinstance(value, str) and len(value) <= 254:
        try:
            return validate_email(value.strip(), check_deliverability=False,
                                  allow_smtputf8=False).ascii_email.lower()
        except EmailNotValidError:
            pass
    abort(400, "Enter a valid email address.")


def credentials(new=False):
    email = address()
    password = body().get("password")
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        abort(400, "Use 8 to 128 characters for your password.")
    if new:
        if password != body().get("confirm"):
            abort(400, "Passwords must match.")
        simple = password.strip().lower()
        if (len(set(simple)) < 4 or simple in {email.split("@")[0], "12345678", "123456789", "1234567890",
                "87654321","abcdefgh","abcd1234","abc12345","qwertyuiop","iloveyou","letmein1","welcome1",
                "admin123","admin1234","passw0rd","careerdna","football","baseball","sunshine"}
                or re.fullmatch(r"(password|qwerty|welcome|letmein|admin)[0-9!@#$%]*", simple)):
            abort(400, "Choose a less common password or a longer passphrase.")
    return email, password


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
        storage.serialize(g.db, "account:"+user["email"])
        if not g.db.execute("SELECT 1 FROM users WHERE id=? AND password=?", (user["id"],user["password"])).fetchone():
            abort(401, "Please sign in again.")
        g.db.execute("DELETE FROM sessions WHERE expires<=? OR token=?", (time.time(), digest(request.cookies.get("career",""))))
        g.db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(token), user["id"], int(time.time())+TTL))
    result = snapshot(user)
    result.set_cookie("career", token, httponly=True, secure=current_app.config["SECURE"], samesite="Lax", max_age=TTL)
    return result


_dummy = generate_password_hash(secrets.token_hex(20))


@api.post("/register")
def register():
    email, password = credentials(new=True)
    name = body().get("name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 80 or not name.isprintable():
        abort(400, "Enter your full name.")
    hashed = generate_password_hash(password, method="scrypt")
    with g.db:
        storage.serialize(g.db, "account:" + email)
        created = g.db.execute(
            "INSERT INTO users(email,password,state,version,verified) VALUES(?,?,?,?,0) "
            "ON CONFLICT(email) DO NOTHING",
            (email, hashed, json.dumps({"profile": {"Name": name.strip()}}), secrets.token_hex(16)),
        )
        if not created.rowcount:
            abort(409, "This email address is already registered. Please log in.")
        g.db.execute("DELETE FROM challenges WHERE email=?", (email,))
        user = g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    return issue(user)


@api.post("/login")
def login():
    email,password=credentials()
    limit("login"+digest(email), 10, 900)
    user=g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    valid = check_password_hash(user["password"] if user else _dummy, password)
    if not valid or not user:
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
            g.db.execute("DELETE FROM challenges WHERE email=?", (g.user["email"],))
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
