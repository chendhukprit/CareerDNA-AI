"""Direct, password-only authentication and retired email endpoint checks."""
import sqlite3
from contextlib import closing
from unittest.mock import patch
from testbase import DatabaseTest
from app import app
from werkzeug.security import check_password_hash, generate_password_hash


class PasswordRegistration(DatabaseTest):
    def setUp(self):
        super().setUp()
        self.client = app.test_client()
        self.data = dict(email="fictional+test@example.org", name="Example Student",
                         password="Ar7!kL8p", confirm="Ar7!kL8p")

    def post(self, route, **kw):
        return self.client.post("/api/"+route, headers={"X-Career":"1"}, json={**self.data, **kw})

    def test_eight_characters_and_no_email_claim(self):
        with patch("recovery.deliver",side_effect=AssertionError("Unexpected mail call")):
            result = self.post("register")
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json["state"]["profile"]["Name"], "Example Student")
            self.assertEqual(self.client.get("/api/me").status_code,200)
        with closing(sqlite3.connect(app.config["DATABASE"])) as db:
            hashed, verified = db.execute("SELECT password,verified FROM users").fetchone()
            self.assertTrue(check_password_hash(hashed,self.data["password"]))
            self.assertEqual(verified,0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM challenges").fetchone()[0],0)
        self.assertEqual(self.post("logout").status_code,200)
        self.assertEqual(self.post("login", password="wrong-pass").status_code,401)
        self.assertEqual(self.post("login").status_code,200)

    def test_duplicate(self):
        self.assertEqual(self.post("register").status_code,200)
        self.assertEqual(self.post("register",email=self.data["email"].upper()).status_code,409)

    def test_validation(self):
        for email in ("user@","bad..email@example.com","a b@example.org","missing-domain"):
            self.assertEqual(self.post("register",email=email).status_code,400)
        self.assertEqual(self.post("register",name="  ").status_code,400)
        self.assertEqual(self.post("register",confirm="mismatch").status_code,400)
        self.assertEqual(self.post("register",password="Ab12!xy",confirm="Ab12!xy").status_code,400)
        self.assertEqual(self.post("register",password="password",confirm="password").status_code,400)

    def test_prior_accounts(self):
        for verified in (0,1):
            email = f"existing{verified}@example.org"
            with closing(sqlite3.connect(app.config["DATABASE"])) as db, db:
                db.execute("INSERT INTO users(email,password,state,verified) VALUES(?,?,?,?)",
                           (email, generate_password_hash(self.data["password"]),
                            '{"profile":{"Name":"Saved profile"}}', verified))
            result = self.post("login",email=email)
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json["state"]["profile"]["Name"],"Saved profile")
            self.post("logout")

    def test_email_routes_unmounted(self):
        endpoints = {rule.rule for rule in app.url_map.iter_rules()}
        for action in ("resend","recover","verify","reset"):
            self.assertNotIn("/api/"+action,endpoints)

    def test_logout_revokes_cookie(self):
        self.post("register")
        token = self.client.get_cookie("career").value
        self.post("logout")
        self.client.set_cookie("career",token)
        self.assertEqual(self.client.get("/api/me").status_code,401)
