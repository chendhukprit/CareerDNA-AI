import os
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from email.headerregistry import Address
from email.errors import MessageError

from flask import abort, g, jsonify
from werkzeug.security import generate_password_hash
from accounts import api, body, credentials, digest, limit


def transport():
    mode = os.getenv("SMTP_SECURITY", "ssl").strip().lower()
    if mode not in ("ssl", "starttls"):
        raise ValueError("Unsupported SMTP security mode")
    port = int(os.getenv("SMTP_PORT") or (465 if mode == "ssl" else 587))
    if not 1 <= port <= 65535:
        raise ValueError("Invalid SMTP port")
    return mode, port


def configured():
    try:
        transport()
    except ValueError:
        return False
    return all(os.getenv(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"))


def deliver(address, token):
    message = EmailMessage()
    message["From"] = os.environ["SMTP_FROM"]
    recipient = Address(addr_spec=address)
    if recipient.addr_spec != address or not recipient.domain:
        raise ValueError("Expected a single recipient")
    message["To"] = recipient
    message["Subject"] = "CareerDNA password reset"
    message.set_content(f"Your single-use code expires in 15 minutes.\n\n{token}\n\nIgnore this email if you did not request it.")
    mode, port = transport()
    context = ssl.create_default_context()
    host = os.environ["SMTP_HOST"]
    client = (smtplib.SMTP_SSL(host, port, timeout=10, context=context)
              if mode == "ssl" else smtplib.SMTP(host, port, timeout=10))
    with client as smtp:
        if mode == "starttls":
            smtp.starttls(context=context)
        smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        smtp.send_message(message, to_addrs=[address])


@api.post("/recover")
def recover():
    if not configured():
        abort(503, "Email recovery has not been configured.")
    email = body().get("email")
    if not isinstance(email, str) or len(email) > 254:
        abort(400)
    email = email.lower()
    limit("recover"+digest(email), 3, 3600)
    user = g.db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
    if user:
        token = secrets.token_urlsafe(32)
        with g.db:
            g.db.execute("INSERT OR REPLACE INTO password_resets VALUES(?,?,?)",
                         (digest(token), user["id"], time.time()+900))
        try:
            deliver(email, token)
        except (OSError, ValueError, MessageError):
            with g.db:
                g.db.execute("DELETE FROM password_resets WHERE token=?", (digest(token),))
    return jsonify(ok=True)


@api.post("/reset")
def reset():
    email, password = credentials()
    code = body().get("code")
    if not isinstance(code, str) or len(code) > 100:
        abort(400)
    with g.db:
        row = g.db.execute(
            "DELETE FROM password_resets WHERE token=? AND expires>? "
            "AND uid=(SELECT id FROM users WHERE email=?) RETURNING uid",
            (digest(code.strip()), time.time(), email)).fetchone()
        if not row:
            abort(400, "Invalid or expired code.")
        g.db.execute("UPDATE users SET password=? WHERE id=?",
                     (generate_password_hash(password), row["uid"]))
        g.db.execute("DELETE FROM sessions WHERE uid=?", (row["uid"],))
    return jsonify(ok=True)
