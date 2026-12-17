import re
from pathlib import Path
import os
import json
import http.client
from contextlib import closing
from flask import request, current_app
from accounts import address, issue
from storage import serialize
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from email.headerregistry import Address
from email.errors import MessageError

from flask import abort, g, jsonify
from werkzeug.security import generate_password_hash
from accounts import body, credentials, digest, limit
from flask import Blueprint

# Dormant email flows. This blueprint is not mounted by the application.
api = Blueprint("email_challenges", __name__, url_prefix="/api")


MAIL_KEYS = {"RESEND_API_KEY", "SMTP_FROM", "SMTP_HOST", "SMTP_USER",
             "SMTP_PASSWORD", "SMTP_SECURITY", "SMTP_PORT"}


def mail_settings(path=None):
    """Read the sender as one unit so local and hosted credentials cannot mix."""
    configured_env = {k: os.environ[k] for k in MAIL_KEYS if os.environ.get(k, "").strip()}
    if configured_env.keys() - {"SMTP_PORT", "SMTP_SECURITY"} or os.getenv("RENDER") == "true":
        return configured_env
    values = {}
    try:
        with (path or Path(__file__).with_name(".env")).open(encoding="utf-8-sig") as file:
            for line in file:
                name, sep, value = line.partition("=")
                name, value = name.strip(), value.strip()
                if sep and name in MAIL_KEYS:
                    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                        value = value[1:-1]
                    if value:
                        values[name] = value
    except (OSError, UnicodeError):
        return configured_env
    # Port/security defaults alone should not hide a complete local Resend sender.
    if values.get("RESEND_API_KEY"):
        return values
    return {**values, **configured_env}


def transport(settings=None):
    settings = mail_settings() if settings is None else settings
    mode = settings.get("SMTP_SECURITY", "ssl").strip().lower()
    if mode not in ("ssl", "starttls"):
        raise ValueError("Unsupported SMTP security mode")
    port = int(settings.get("SMTP_PORT") or (465 if mode == "ssl" else 587))
    if not 1 <= port <= 65535:
        raise ValueError("Invalid SMTP port")
    return mode, port


def configured():
    settings = mail_settings()
    if settings.get("RESEND_API_KEY"):
        return bool(settings.get("SMTP_FROM"))
    try:
        transport(settings)
    except ValueError:
        return False
    return all(settings.get(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"))


def deliver(address, token, purpose="reset"):
    settings = mail_settings()
    if not settings.get("SMTP_FROM") or not (settings.get("RESEND_API_KEY") or all(
            settings.get(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"))):
        raise ValueError("Incomplete email settings")
    message = EmailMessage()
    message["From"] = settings["SMTP_FROM"]
    recipient = Address(addr_spec=address)
    if recipient.addr_spec != address or not recipient.domain:
        raise ValueError("Expected a single recipient")
    message["To"] = recipient
    action = "verify your email" if purpose == "register" else "reset your password"
    message["Subject"] = "CareerDNA AI | " + action.capitalize()
    message.set_content(f"Your CareerDNA AI code to {action} is valid for 5 minutes.\n\n{token}\n\n"
                        "Enter it in the same browser. Never share this code. If you did not request it, ignore this email.")
    if settings.get("RESEND_API_KEY"):
        payload = dict(to=[address], subject=message["Subject"], text=message.get_content())
        payload["from"] = settings["SMTP_FROM"]
        with closing(http.client.HTTPSConnection("api.resend.com",timeout=10)) as client:
            client.request("POST", "/emails", json.dumps(payload), {
                "Authorization":"Bearer "+settings["RESEND_API_KEY"],
                "Content-Type":"application/json","User-Agent":"CareerDNA/2.0"})
            response = client.getresponse()
            if response.status not in (200,201) or not json.loads(response.read(16384)).get("id"):
                raise OSError("Delivery refused")
        return
    mode, port = transport(settings)
    context = ssl.create_default_context()
    host = settings["SMTP_HOST"]
    client = (smtplib.SMTP_SSL(host, port, timeout=10, context=context)
              if mode == "ssl" else smtplib.SMTP(host, port, timeout=10))
    with client as smtp:
        if mode == "starttls":
            smtp.starttls(context=context)
        smtp.login(settings["SMTP_USER"], settings["SMTP_PASSWORD"])
        smtp.send_message(message, to_addrs=[address])



def proof(nonce, code, purpose, email):
    return digest("|".join((nonce, code, purpose, email)))


def require_sender():
    if not configured():
        if os.getenv("RENDER") != "true" and request.remote_addr in ("127.0.0.1", "::1"):
            abort(503, "Email setup is incomplete. Set RESEND_API_KEY and SMTP_FROM in frontend/backend/.env or configure a complete SMTP sender.")
        abort(503, "Email delivery is not configured. Contact the site owner.")


def delivery_failed(db, nonce, previous):
    # A resend must leave the original browser able to retry without making
    # either code usable or extending the old challenge's lifetime.
    with db:
        if previous is None:
            db.execute("DELETE FROM challenges WHERE browser=?", (digest(nonce),))
        else:
            db.execute("UPDATE challenges SET proof='', attempts=5, browser=?, created=? WHERE browser=?",
                       (previous["browser"], previous["created"], digest(nonce)))


def send_code(email, purpose, pending=None):
    require_sender()
    resending = pending is None
    limit("send:"+digest(email), 5, 3600)
    now = int(time.time())
    code = f"{secrets.randbelow(1000000):06d}"
    nonce = secrets.token_urlsafe(32)
    cookie = "challenge_"+purpose
    with g.db:
        serialize(g.db, "account:"+email)
        g.db.execute("DELETE FROM challenges WHERE created<=?", (now-300,))
        old = g.db.execute("SELECT * FROM challenges WHERE email=? AND purpose=?", (email,purpose)).fetchone()
        if old and now-old["created"] < 60:
            abort(429, f"Wait {60-(now-old['created'])} seconds before requesting another code.")
        if pending is None:
            if not old or not secrets.compare_digest(old["browser"], digest(request.cookies.get(cookie,""))):
                abort(400, "Start again to request a new code.")
            pending = old["pending"]
        user = g.db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
        if purpose == "register" and user:
            abort(409, "Cannot create this account. Try signing in or resetting your password.")
        send = purpose == "register" or bool(user)
        if purpose == "reset":
            pending = str(user["id"]) if user else ""
        g.db.execute("DELETE FROM challenges WHERE email=? AND purpose=?", (email,purpose))
        g.db.execute("INSERT INTO challenges VALUES(?,?,?,?,?,?,?)",
                     (email,purpose,proof(nonce,code,purpose,email),digest(nonce),now,0,pending))
    if send:
        try:
            deliver(email,code,purpose)
        except (OSError, ValueError, MessageError, http.client.HTTPException, AttributeError):
            delivery_failed(g.db, nonce, old if resending else None)
            abort(503,"Email could not be sent. Check your address and try again later.")
    result = jsonify(ok=True, expires=now+300, resend=now+60, serverTime=int(time.time()))
    result.set_cookie(cookie,nonce,httponly=True,secure=current_app.config["SECURE"],samesite="Lax",max_age=300)
    return result


@api.post("/register")
def register():
    email,password = credentials(new=True)
    name = body().get("name")
    if not isinstance(name,str) or not 1 <= len(name.strip()) <= 80 or not name.isprintable():
        abort(400,"Enter a valid name.")
    if email.split("@")[1] in {"mailinator.com","10minutemail.com","guerrillamail.com","yopmail.com"}:
        abort(400,"Use an email address you can keep for account recovery.")
    require_sender()
    return send_code(email,"register",json.dumps([name.strip(),generate_password_hash(password)]))


@api.post("/recover")
def recover():
    return send_code(address(),"reset","")


@api.post("/resend")
def resend():
    purpose = body().get("purpose")
    if purpose not in ("reset","register"):
        abort(400)
    return send_code(address(),purpose)


def consume(email, purpose, password=None):
    limit("verify:"+digest(email), 15, 900)
    cookie = "challenge_"+purpose
    nonce = request.cookies.get(cookie,"")
    code = body().get("code")
    good = False
    with g.db:
        serialize(g.db, "account:"+email)
        row = g.db.execute("SELECT * FROM challenges WHERE email=? AND purpose=?", (email,purpose)).fetchone()
        if row and row["created"]+300 <= time.time():
            g.db.execute("DELETE FROM challenges WHERE browser=?", (row["browser"],))
        elif row and row["attempts"] < 5 and secrets.compare_digest(row["browser"],digest(nonce)):
            good = (isinstance(code,str) and re.fullmatch("[0-9]{6}",code)
                    and secrets.compare_digest(row["proof"],proof(nonce,code,purpose,email)))
            if not good:
                g.db.execute("UPDATE challenges SET attempts=attempts+1 WHERE browser=?", (row["browser"],))
            else:
                g.db.execute("DELETE FROM challenges WHERE email=?", (email,))
                if purpose == "register":
                    name, hashed = json.loads(row["pending"])
                    g.db.execute("INSERT INTO users(email,password,state,version,verified) VALUES(?,?,?,?,1)",
                                 (email,hashed,json.dumps({"profile":{"Name":name}}),secrets.token_hex(16)))
                else:
                    uid = int(row["pending"] or 0)
                    if not g.db.execute("UPDATE users SET password=?,verified=1 WHERE id=? AND email=?",
                                        (generate_password_hash(password),uid,email)).rowcount:
                        abort(400,"Invalid or expired code.")
                    g.db.execute("DELETE FROM sessions WHERE uid=?", (uid,))
    if not good:
        abort(400,"Invalid or expired code.")
    result = issue(g.db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()) if purpose=="register" else jsonify(ok=True)
    result.delete_cookie(cookie)
    return result


@api.post("/verify")
def verify():
    return consume(address(),"register")


@api.post("/reset")
def reset():
    email,password = credentials(new=True)
    return consume(email,"reset",password)
