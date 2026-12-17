import sqlite3
from contextlib import closing
from app import app
from testbase import DatabaseTest
from test_accounts import H, USER
from verification import BANK


class QuizTests(DatabaseTest):
    def setUp(self):
        super().setUp()
        self.a = app.test_client()
        self.b = app.test_client()
        self.a.post("/api/register",json=USER,headers=H)

    def start(self,skill):
        result = self.a.post("/api/verification/start",json={"skill":skill},headers=H)
        self.assertEqual(result.status_code,200)
        data=result.json
        self.assertEqual(len(data["questions"]),5)
        for item in data["questions"]:
            self.assertEqual(set(item), {"options","prompt"})
            self.assertEqual(len(set(item["options"])),3)
        return data

    def test_scoring(self):
        for skill, rows in BANK.items():
            data=self.start(skill)
            correct={q[1]:q[2][0] for q in rows}
            answers=[q["options"].index(correct[q["prompt"]]) for q in data["questions"]]
            answers[0]=(answers[0]+1)%3
            response=self.a.post("/api/verification/submit",json=dict(attempt=data["attempt"],answers=answers),headers=H)
            self.assertEqual(response.json["result"]["score"],4)
            self.assertEqual(len(response.json["result"]["weak"]),1)
            self.assertFalse(response.json["feedback"][0]["correct"])
        saved=self.a.get("/api/me").json
        self.assertEqual(len(saved["state"]["checks"]),len(BANK))
        saved["state"]["checks"]["Python"]["score"]=5
        self.assertEqual(self.a.put("/api/me",json=saved,headers=H).status_code,200)
        self.assertEqual(self.a.get("/api/me").json["state"]["checks"]["Python"]["score"],4)

    def test_isolation_and_replay(self):
        data=self.start("SQL")
        payload=dict(attempt=data["attempt"],answers=[0]*5)
        def submit(client):
            return client.post("/api/verification/submit",json=payload,headers=H).status_code
        self.assertEqual(submit(self.b),401)
        self.b.post("/api/register",json={**USER,"email":"b@example.org"},headers=H)
        self.assertEqual(submit(self.b),409)
        self.assertEqual(submit(self.a),200)
        self.assertEqual(submit(self.a),409)
        self.assertNotIn("checks",self.b.get("/api/me").json["state"])
        payload["attempt"]=self.start("Java")["attempt"]
        with closing(sqlite3.connect(app.config["DATABASE"])) as db:
            db.execute("UPDATE quiz_attempts SET expires=0")
            db.commit()
        self.assertEqual(submit(self.a),409)
        payload["answers"]=[False]*5
        self.assertEqual(submit(self.a),400)
