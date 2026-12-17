from unittest.mock import patch
from datetime import datetime, timezone
import json
import time
from app import app
from testbase import DatabaseTest
from test_accounts import H, USER
import opportunities as opp


class Opportunities(DatabaseTest):
    def setUp(self):
        super().setUp()
        self.job = dict(text="Engineering Intern", categories={"location":"Bengaluru"},
                        applyUrl="https://jobs.lever.co/paytm/12345678-1234-1234-1234-123456789012/apply",
                        descriptionPlain="Pursuing a degree. Skills: Python and SQL.")
        self.row = opp.posting("Paytm",self.job)

    def test_verification(self):
        for bad in ("https://jobs.ashbyhq.com/PostHog/broken","https://jobs.lever.co.fake/paytm/test",
                    "https://jobs.lever.co@localhost/apply","http://127.0.0.1/"):
            self.assertFalse(opp.allowed(bad))
        for page in ("<title>Page not found</title><form>", "<title>Engineering Intern</title>job not found<form>",
                     "<title>Engineering Intern</title>"):
            with patch("opportunities.request",return_value=page):
                self.assertIsNone(opp.verify(self.row))
        with patch("opportunities.request",return_value="<title>Paytm - Engineering Intern</title><form>"):
            self.assertIn("Verified",opp.verify(self.row))
        with patch("opportunities.request",side_effect=TimeoutError):
            self.assertIsNone(opp.verify(self.row))

    def test_expired_senior_duplicate(self):
        self.assertFalse(opp.current({"Deadline":"2001-01-01"}))
        self.assertIsNone(opp.posting("Paytm",{**self.job,"text":"Senior Associate"}))
        self.assertIsNone(opp.posting("Paytm",{**self.job,"descriptionPlain":"Requires 5+ years of experience"}))
        self.assertIsNone(opp.event({"open_state":"closed"}))
        with patch("opportunities.candidates",return_value=[self.row,self.row]),patch("opportunities.verify",return_value=self.row):
            self.assertEqual(len(opp.collect()),1)

    def test_refresh(self):
        client=app.test_client()
        url="/api/opportunities/refresh"
        self.assertEqual(client.post(url,headers=H,json={}).status_code,401)
        client.post("/api/register",json=USER,headers=H)
        item={**self.row,"Verified":datetime.now(timezone.utc).isoformat()}
        with patch.dict(opp.os.environ,LIVE_UPDATES="1"),patch("opportunities.collect",return_value=[item]) as collect:
            self.assertTrue(client.post(url,json={},headers=H).json["started"])
            for _ in range(30):
                snapshot=client.get("/api/sources").json["opportunities"]
                if not snapshot["checking"]:
                    break
                time.sleep(.02)
            self.assertEqual(snapshot["items"],[item])
            self.assertFalse(client.post(url,json={},headers=H).json["started"])
            self.assertEqual(collect.call_count,1)
            with patch("opportunities.time.time",return_value=time.time()+4000):
                self.assertFalse(client.get("/api/sources").json["opportunities"]["items"])

    def test_retry_and_no_access_bypass(self):
        import urllib.error
        with patch("opportunities.download",side_effect=[TimeoutError(), "page"]) as load,patch("opportunities.time.sleep"):
            self.assertEqual(opp.request(self.row["Link"],100),"page")
            self.assertEqual(load.call_count,2)
        denied=urllib.error.HTTPError(self.row["Link"],403,"Forbidden",{},None)
        with patch("opportunities.download",side_effect=denied) as load:
            self.assertIsNone(opp.verify(self.row))
            self.assertEqual(load.call_count,1)
