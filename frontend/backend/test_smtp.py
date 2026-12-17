import os
import shutil
import smtplib
import socket
import ssl
import subprocess
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from email import policy
from email.parser import BytesParser
from pathlib import Path
from unittest.mock import patch

import recovery
from testbase import DatabaseTest


def mailbox(listener, context, mode):
    conn, _ = listener.accept()
    conn.settimeout(5)

    def send(line):
        conn.sendall(line + b"\r\n")

    def expect(prefix):
        line = stream.readline()
        if not line.lower().startswith(prefix.lower()):
            raise AssertionError(f"Expected {prefix!r}")

    with conn:
        if mode != "ssl":
            send(b"220 localhost")
            with conn.makefile("rb") as stream:
                expect(b"EHLO ")
                if mode == "refuse":
                    send(b"250 localhost")
                    expect(b"QUIT")
                    send(b"221 bye")
                    return
                send(b"250-localhost\r\n250 STARTTLS")
                expect(b"STARTTLS")
                send(b"220 ready")
        with context.wrap_socket(conn, server_side=True) as secure:
            conn = secure
            with secure.makefile("rb") as stream:
                if mode == "ssl":
                    send(b"220 localhost")
                expect(b"EHLO ")
                send(b"250-localhost\r\n250 AUTH PLAIN")
                expect(b"AUTH PLAIN AHUAcA==")
                send(b"235 authenticated")
                expect(b"MAIL FROM:<sender@example.org>")
                send(b"250 ok")
                expect(b"RCPT TO:<student@example.org>")
                send(b"250 ok")
                expect(b"DATA")
                send(b"354 continue")
                lines = []
                while line := stream.readline():
                    if line == b".\r\n":
                        break
                    lines.append(line)
                send(b"250 received")
                expect(b"QUIT")
                send(b"221 bye")
                return BytesParser(policy=policy.default).parsebytes(b"".join(lines))


class MailTest(DatabaseTest):
    def test_local_sender(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, {}, clear=True):
            path = Path(folder)/".env"
            path.write_text("SMTP_HOST=localhost\nSMTP_PORT=2525\nGEMINI_API_KEY=ignored\n")
            self.assertEqual(recovery.mail_settings(path), {"SMTP_HOST":"localhost","SMTP_PORT":"2525"})
            path.write_text("SMTP_FROM=sender@example.org\n")
            self.assertEqual(recovery.mail_settings(path), {"SMTP_FROM":"sender@example.org"})
            os.environ["SMTP_HOST"]="remote"
            self.assertEqual(recovery.mail_settings(path), {"SMTP_HOST":"remote"})
            del os.environ["SMTP_HOST"]
            os.environ["RENDER"]="true"
            self.assertEqual(recovery.mail_settings(path), {})

    def test_invalid_config(self):
        for mode, port in (("plain", "25"), ("ssl", "0"), ("ssl", "65536"), ("ssl", "x")):
            with self.subTest(mode=mode, port=port), patch.dict(
                os.environ, SMTP_SECURITY=mode, SMTP_PORT=port
            ), self.assertRaises(ValueError):
                recovery.transport()

    def test_dormant_transport(self):
        openssl = shutil.which("openssl") or r"C:\Program Files\Git\usr\bin\openssl.exe"
        if not Path(openssl).exists():
            self.skipTest("OpenSSL required for temporary TLS certificate")
        with tempfile.TemporaryDirectory() as folder:
            cert, key = Path(folder)/"cert.pem", Path(folder)/"key.pem"
            subprocess.run([openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes",
                            "-days", "1", "-subj", "/CN=localhost", "-addext",
                            "subjectAltName=IP:127.0.0.1", "-keyout", key, "-out", cert],
                           check=True, capture_output=True)
            server = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            server.load_cert_chain(cert, key)
            trust = ssl.create_default_context(cafile=str(cert))
        email = "student@example.org"
        for mode in ("register", "ssl", "starttls", "refuse"):
            with self.subTest(mode=mode), socket.create_server(("127.0.0.1", 0)) as listener, \
                    ThreadPoolExecutor(1) as pool, patch.dict(
                        os.environ, RESEND_API_KEY="", SMTP_HOST="127.0.0.1", SMTP_PORT=str(listener.getsockname()[1]),
                        SMTP_SECURITY="ssl" if mode == "ssl" else "starttls",
                        SMTP_USER="u", SMTP_PASSWORD="p", SMTP_FROM="sender@example.org"
                    ), patch("recovery.ssl.create_default_context", return_value=trust):
                listener.settimeout(5)
                result = pool.submit(mailbox, listener, server, mode)
                if mode == "refuse":
                    with self.assertRaises(smtplib.SMTPNotSupportedError):
                        recovery.deliver(email, "unused")
                    result.result()
                    continue
                purpose = "register" if mode == "register" else "reset"
                recovery.deliver(email, "transport-test", purpose)
                message = result.result()
                self.assertEqual(message["To"], email)
                self.assertIn("verify" if purpose=="register" else "reset",str(message["Subject"]).lower())
