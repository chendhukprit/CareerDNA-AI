"""Public source ingestion. No student data or user-provided URLs leave the server."""
import concurrent.futures
import json
import logging
import os
import re
import sqlite3
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from contextlib import closing
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from skills import detect_skills

BOARDS = {"notion": "Notion", "ramp": "Ramp", "replit": "Replit",
          "linear": "Linear", "posthog": "PostHog", "quora": "Quora"}
SOURCES = {name: ("jobs", f"https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true")
           for slug, name in BOARDS.items()}
SOURCES.update({
    "GitHub Blog": ("news", "https://blog.github.com/feed/"),
    "Cloudflare Blog": ("news", "https://blog.cloudflare.com/rss/"),
    **{name: ("release", "https://api.github.com/repos/"+repo+"/releases/latest")
       for name, repo in {"React":"facebook/react", "Vue":"vuejs/core",
                          "TypeScript":"microsoft/TypeScript","Rust":"rust-lang/rust",
                          "Node.js":"nodejs/node"}.items()}
})
SOURCES["React"] = ("release","https://api.github.com/repositories/10270250/releases/latest")


def timestamp(t):
    return datetime.fromtimestamp(t, timezone.utc).isoformat() if t else None


def safe(url, host):
    parts = urlsplit(url)
    return (parts.scheme == "https" and parts.hostname == host and not parts.username
            and "\\" not in url and not any(ch.isspace() for ch in url))


def parse_jobs(company, raw):
    jobs = json.loads(raw)["jobs"]
    if not isinstance(jobs, list):
        raise ValueError("Invalid postings response")
    result = []
    for job in jobs:
        if not job.get("isListed"):
            continue
        link = job.get("jobUrl","")
        if not safe(link,"jobs.ashbyhq.com"):
            continue
        title = job["title"].strip()
        text = job.get("descriptionPlain") or ""
        intern = job.get("employmentType")=="Intern" or re.search(r"\bintern(ship)?\b",title,re.I)
        item = dict(Type="Internships" if intern else "Jobs", Company=company,
                    Title=title, Source=company+" via Ashby", Link=link,
                    Posted=datetime.fromisoformat(job["publishedAt"].replace("Z","+00:00")).date().isoformat(),
                    Location=job.get("location") or "", Domain=job.get("department") or "",
                    Workplace=job.get("workplaceType") or "",
                    **{"Employment type":re.sub(r"(?<=[a-z])(?=[A-Z])"," ",job.get("employmentType") or "")},
                    Skills=", ".join(detect_skills(title+" "+text)))
        if intern:
            pay = job.get("compensation") or {}
            if job.get("shouldDisplayCompensationOnJobPostings") is not False:
                item["Compensation"] = pay.get("compensationTierSummary") or ""
            lines = [line.strip() for line in text.splitlines() if 10<len(line.strip())<380]
            item["Eligibility excerpt"] = next((line for line in lines if re.search(
                r"\b(currently enrolled|pursuing|graduating|expected graduation|must be eligible|must be enrolled)\b",line,re.I)),"")
            deadline = next((line for line in lines if re.search(
                r"application deadline|applications close|apply by",line,re.I)),"")
            if deadline:
                item["Deadline excerpt"] = deadline
                exact = re.search(r"(?:deadline|close|apply by)[: ]+(\d{4}-\d{2}-\d{2})\b",deadline,re.I)
                if exact:
                    try:
                        item["Deadline"] = datetime.fromisoformat(exact[1]).date().isoformat()
                    except ValueError:
                        pass
        result.append(item)
    return result


def parse(name, raw):
    kind, url = SOURCES[name]
    if kind=="jobs":
        return parse_jobs(name,raw)
    if kind=="release":
        release=json.loads(raw)
        if not safe(release["html_url"],"github.com"):
            raise ValueError("Unexpected release URL")
        stamp=datetime.fromisoformat(release["published_at"].replace("Z","+00:00"))
        return [dict(title=name+" "+release["tag_name"],link=release["html_url"],
                     published=stamp.isoformat(),source=name,kind=kind)]
    if b"<!ENTITY" in raw.upper() or b"<!DOCTYPE" in raw.upper():
        raise ValueError("Unsupported XML")
    records=[]
    for item in ET.fromstring(raw).findall("./channel/item")[:10]:
        link=item.findtext("link","").strip()
        if safe(link,urlsplit(url).hostname) or (name=="GitHub Blog" and safe(link,"github.blog")):
            records.append(dict(title=item.findtext("title","").strip(),link=link,
                                published=parsedate_to_datetime(item.findtext("pubDate")).isoformat(),
                                source=name,kind=kind))
    if not records:
        raise ValueError("Empty RSS response")
    return records


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(name):
    request=urllib.request.Request(SOURCES[name][1], headers={"User-Agent":"CareerDNA/2.0","Accept-Encoding":"identity"})
    with urllib.request.build_opener(NoRedirect()).open(request,timeout=15) as response:
        data=response.read(12_000_001)
        if len(data)>12_000_000:
            raise ValueError("Source too large")
    return parse(name,data)


# Public destinations stay independent of the machine-readable feeds.
SOURCE_PAGES = {
    "Notion": "https://www.notion.com/careers",
    "Ramp": "https://ramp.com/careers",
    "Replit": "https://replit.com/careers",
    "Linear": "https://linear.app/careers",
    "PostHog": "https://posthog.com/careers",
    "Quora": "https://jobs.ashbyhq.com/quora",
    "GitHub Blog": "https://github.blog/",
    "Cloudflare Blog": "https://blog.cloudflare.com/",
    "React": "https://github.com/react/react/releases",
    "Vue": "https://github.com/vuejs/core/releases",
    "TypeScript": "https://github.com/microsoft/TypeScript/releases",
    "Rust": "https://github.com/rust-lang/rust/releases",
    "Node.js": "https://github.com/nodejs/node/releases",
}


def interval():
    return max(3600,int(os.getenv("LIVE_SECONDS","21600")))


def refresh(path):
    with closing(sqlite3.connect(path,timeout=15)) as db:
        now=int(time.time())
        with db:
            db.execute("BEGIN IMMEDIATE")
            due=[key for key in SOURCES if not db.execute(
                "SELECT 1 FROM feed_cache WHERE name=? AND attempted>?",(key,now-interval())).fetchone()]
            db.executemany("INSERT INTO feed_cache(name,attempted) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET attempted=excluded.attempted",
                           [(k,now) for k in due])
        if not due:
            return
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            pending={pool.submit(fetch,k):k for k in due}
            for future in concurrent.futures.as_completed(pending):
                key=pending[future]
                try:
                    payload=json.dumps(future.result(),ensure_ascii=False)
                except Exception as exc:
                    logging.warning("Could not update %s (%s)",key,type(exc).__name__)
                    with db:
                        db.execute("UPDATE feed_cache SET failed=1 WHERE name=?",(key,))
                    continue
                with db:
                    db.execute("UPDATE feed_cache SET payload=?,updated=?,failed=0 WHERE name=?",
                               (payload,int(time.time()),key))


def read(db):
    items,news,registry=[],[],[]
    now=time.time()
    for row in db.execute("SELECT * FROM feed_cache ORDER BY name"):
        name=row["name"]
        if name not in SOURCES:
            continue
        kind,_=SOURCES[name]
        updated=row["updated"]
        recent=updated and now-updated < (86400 if kind=="jobs" else 7*86400)
        state=("Unavailable" if row["failed"] or now-row["attempted"]>90 else "Updating") if not recent else (
               "Stale" if row["failed"] or now-updated>interval()+120 else "Cached")
        registry.append(dict(name=name,url=SOURCE_PAGES.get(name),kind=kind,status=state,updated=timestamp(updated),attempted=timestamp(row["attempted"])))
        if recent:
            records=json.loads(row["payload"])
            if kind=="jobs":
                items.extend({**r,"Retrieved":timestamp(updated),"Feed status":state} for r in records)
            else:
                news.extend({**r,"updated":timestamp(updated),"status":state} for r in records)
    news.sort(key=lambda x:datetime.fromisoformat(x["published"]), reverse=True)
    return dict(items=items,news=news,registry=registry,interval=interval())


def start(app):
    if os.getenv("LIVE_UPDATES","1")=="0":
        return
    def worker():
        while True:
            try:
                import opportunities
                opportunities.refresh(app.config["DATABASE"])
                refresh(app.config["DATABASE"])
            except Exception:
                logging.exception("Scheduled source update interrupted")
            time.sleep(60)
    threading.Thread(target=worker,name="career-feeds",daemon=True).start()
