from unittest.mock import patch
import json
from app import app
import live
from testbase import DatabaseTest
from test_accounts import USER,H


class Feeds(DatabaseTest):
    def test_public_pages(self):
        self.assertEqual(set(live.SOURCES), set(live.SOURCE_PAGES))
        for name, url in live.SOURCE_PAGES.items():
            self.assertTrue(url.startswith("https://"))
            self.assertNotEqual(url, live.SOURCES[name][1])
            self.assertNotIn("://api.", url)

    def test_parse(self):
        row=dict(isListed=True,jobUrl="https://jobs.ashbyhq.com/test/1",
                 title="Engineering Intern",employmentType="Intern",publishedAt="2026-01-01T00:00:00Z",
                 descriptionPlain="Currently enrolled in a degree program\nPython JavaScript C++")
        def jobs():
            return live.parse_jobs("Test",json.dumps(dict(jobs=[row])))
        item=jobs()[0]
        self.assertEqual(item["Type"],"Internships")
        self.assertEqual(item["Skills"],"Python, JavaScript, C++")
        self.assertIn("enrolled",item["Eligibility excerpt"])
        self.assertNotIn("Deadline",item)
        self.assertFalse(item["Compensation"])
        row.update(isListed=False)
        self.assertFalse(jobs())
        row.update(isListed=True,jobUrl="https://jobs.ashbyhq.com.example.org/test")
        self.assertFalse(jobs())

    def test_schedule(self):
        client=app.test_client()
        client.post("/api/register",json=USER,headers=H)
        path=app.config["DATABASE"]
        with patch.dict(live.SOURCES,{"Notion":live.SOURCES["Notion"]},clear=True), patch("live.fetch") as fetch, patch("live.time.time",return_value=1000000) as clock,patch.dict(live.os.environ,LIVE_SECONDS="3600",LIVE_UPDATES="1",CAREER_FEED=""):
            fetch.return_value=[{"Title":"Test","Link":"https://example.org","Type":"Internships"}]
            live.refresh(path)
            live.refresh(path)
            self.assertEqual(fetch.call_count,1)
            self.assertEqual(len(client.get("/api/sources").json["items"]),1)
            clock.return_value+=3601
            fetch.side_effect=TimeoutError()
            live.refresh(path)
            cached=client.get("/api/sources").json
            self.assertEqual(cached["registry"][0]["updated"],live.timestamp(1000000))
            self.assertEqual(cached["registry"][0]["url"],live.SOURCE_PAGES["Notion"])
            self.assertEqual(cached["registry"][0]["status"],"Stale")
            self.assertEqual(len(cached["items"]),1)
            clock.return_value+=86400
            self.assertFalse(client.get("/api/sources").json["items"])

    def test_news(self):
        with self.assertRaises(ValueError):
            live.parse("GitHub Blog",b"<!DOCTYPE rss><rss/>")
        xml=b"<rss><channel><item><title>Test</title><link>https://github.blog/test</link><pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate></item></channel></rss>"
        self.assertEqual(live.parse("GitHub Blog",xml)[0]["kind"],"news")
