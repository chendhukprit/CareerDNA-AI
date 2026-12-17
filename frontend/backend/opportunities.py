"""Only issuer-provided links that pass a fresh, role-specific page check are actionable."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timezone
from html import unescape
from urllib.parse import urlsplit
import json
import logging
import os
import re
import sqlite3
import threading
import time
import urllib.request
import urllib.error
import http.client

from live import NoRedirect, timestamp
from skills import detect_skills

KEY = "verified-opportunities-v1"
TTL = 3600
COOLDOWN = 300
BOARDS = {
    "Fam": "https://api.lever.co/v0/postings/fampay?mode=json",
    "Paytm": "https://api.lever.co/v0/postings/paytm?mode=json",
    "Meesho": "https://api.lever.co/v0/postings/meesho?mode=json",
    "Groww": "https://boards-api.greenhouse.io/v1/boards/groww/jobs?content=true",
    "Zscaler": "https://boards-api.greenhouse.io/v1/boards/zscaler/jobs?content=true",
    "Devpost": "https://devpost.com/api/hackathons?status%5B%5D=open",
}
INDIA = re.compile(r"\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|noida|gurgaon|gurugram|chennai|kolkata|ahmedabad|chandigarh|kochi|jaipur|indore|worldwide|anywhere in the world)\b",re.I)
SENIOR = re.compile(r"\b(senior|sr|lead|director|principal|staff|head|manager|architect|vp|chief|iii|iv|ii)\b",re.I)
ENTRY = re.compile(r"\b(graduate|junior|jr|fresher|trainee|apprentice|internship|intern|associate|entry.level|new grad|engineer [i1]|sde [i1])\b",re.I)
YEARS = re.compile(r"\b(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*(?:years?|yrs?)\b(?:\s+of)?(?:\s+\w+){0,3}\s+experience\b",re.I)


def request(url, size):
    # Retry transient transport faults once. A denied or deleted page stays excluded.
    try:
        return download(url, size)
    except urllib.error.HTTPError:
        raise
    except (TimeoutError, urllib.error.URLError, http.client.IncompleteRead, ConnectionError):
        time.sleep(0.5)
        return download(url, size)


def download(url, size):
    req = urllib.request.Request(url, headers={"User-Agent":"CareerDNA/2.0","Accept-Encoding":"identity"})
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=16 if size>3000000 else 9) as resp:
        if resp.status != 200:
            raise ValueError("Unexpected response")
        raw = resp.read(size+1)
        if len(raw)>size:
            raise ValueError("Response too large")
        return raw.decode("utf-8")


def allowed(url):
    try:
        u = urlsplit(url)
        if u.scheme != "https" or u.netloc != u.hostname or u.fragment or re.search(r"[\s\\]",url):
            return False
        if u.hostname=="jobs.lever.co":
            return bool(re.fullmatch(r"/(?:fampay|meesho|paytm)/[a-f0-9-]{36}/apply",u.path))
        if u.hostname in ("job-boards.greenhouse.io","job-boards.eu.greenhouse.io"):
            return bool(re.fullmatch(r"/(?:groww|zscaler)/jobs/\d+",u.path))
        return bool(re.fullmatch(r"[a-z0-9-]+\.devpost\.com",u.hostname or "") and u.path in ("","/"))
    except (TypeError, ValueError):
        return False


def plain(value):
    return unescape(re.sub(r"<[^>]+>", " ", unescape(value or ""))).strip()


def normalize(value):
    return " ".join(re.findall(r"\w+", unescape(value).casefold()))


def verify(item):
    url=item["Link"]
    if not allowed(url):
        return None
    try:
        page=request(url, 2500000)
        title=re.search(r"<title[^>]*>(.*?)</title>",page,re.S|re.I)
        if not title or normalize(item["Title"]) not in normalize(title[1]):
            return None
        if re.search(r"page not found|no longer accepting applications|job (?:is no longer available|not found)|submissions (?:are )?closed|hackathon has ended",plain(page[:120000]),re.I):
            return None
        if item["Type"]=="Hackathons":
            if not re.search(r"join hackathon|register (?:now|for)|join this hackathon|enter hackathon|start a project|register-button|join-button",page,re.I):
                return None
        elif not re.search(r"<form\b|application-form|application_form|apply now|submit application",page,re.I):
            return None
        return {**item,"Verified":timestamp(time.time())}
    except (OSError, ValueError, http.client.HTTPException):
        return None


def posting(company, job):
    lever = "applyUrl" in job
    title = (job.get("text") if lever else job.get("title") or "").strip()
    cat=job.get("categories",{})
    location=cat.get("location","") if lever else job["location"]["name"]
    if not title or not INDIA.search(location) or SENIOR.search(title) or not ENTRY.search(title):
        return None
    if lever:
        desc="\n".join([job.get("descriptionPlain") or "",*(plain(x.get("content")) for x in job.get("lists",[])),job.get("additionalPlain") or ""])
        url=job["applyUrl"]
    else:
        desc=plain(job.get("content"))
        url=job["absolute_url"]
    desc=" ".join(desc.split())
    years=list(YEARS.finditer(desc))
    if re.search(r"\b(?:[3-9]|1\d)\+?\s*(?:years?|yrs?)\s+(?:in|working|building|developing|as a)\b",desc,re.I):
        return None
    if any(int(m[1])>2 for m in years):
        return None
    eligibility=next((part[:300] for part in re.split(r"(?<=[.!?])\s+",desc) if re.search(r"\b(degree|graduating|bachelor|pursuing|enrolled|b\.?tech|eligible|graduation)\b",part,re.I)),"")
    pay=job.get("salaryRange") or {}
    compensation=job.get("salaryDescriptionPlain") or ""
    if pay.get("min") is not None and pay.get("max") is not None and pay.get("currency"):
        compensation=f"{pay['currency']} {pay['min']} – {pay['max']} {pay.get('interval','')}"
    mode=job.get("workplaceType") or ""
    if mode=="unspecified":
        mode=""
    if not mode:
        match=re.search(r"\b(remote|hybrid|on.site)\b",title+" "+location,re.I)
        mode=match[0] if match else ""
    row=dict(Title=title,Company=company,Location=location,Workplace=mode,
             Source=company+(" via Lever" if lever else " via Greenhouse"),Link=url,
             Type="Internships" if re.search(r"\bintern(ship)?\b",title,re.I) else "Jobs",
             Skills=", ".join(detect_skills(title+"\n"+desc)),Eligibility=eligibility,
             Experience=years[0][0] if years else "",Compensation=compensation[:300],
             Posted=(job.get("first_published") or "")[:10])
    if years:
        row["MinimumYears"]=max(int(m[1]) for m in years)
    deadline=re.search(r"\b(?:apply by|application deadline|applications close)\s*[:.]?\s*([^.\n]{1,42})",desc,re.I)
    if deadline:
        exact=re.match(r"\d{4}-\d{2}-\d{2}",deadline[1])
        if not exact:
            return None
        row["Deadline"]=datetime.fromisoformat(exact[0]).date().isoformat()
    if job.get("application_deadline"):
        row["Deadline"]=datetime.fromisoformat(job["application_deadline"].replace("Z","+00:00")).date().isoformat()
    return row


def event(job):
    if not job.get("title","").strip() or job.get("open_state")!="open" or job.get("invite_only") or job.get("winners_announced"):
        return None
    location=job["displayed_location"]["location"]
    if "online" not in location.lower() and not INDIA.search(location):
        return None
    deadline=datetime.strptime(job["submission_period_dates"].split(" - ")[-1],"%b %d, %Y").date().isoformat()
    themes=", ".join(x["name"] for x in job.get("themes",[]))
    return dict(Title=job["title"],Company=job.get("organization_name") or "",Type="Hackathons",
                Source="Devpost",Link=job["url"],Location=location,Workplace="Online" if location=="Online" else "",
                Skills=", ".join(detect_skills(job["title"]+" "+themes)),Deadline=deadline,Themes=themes)


def current(item):
    return not item.get("Deadline") or item["Deadline"]>datetime.now(timezone.utc).date().isoformat()


def candidates(name):
    try:
        data=json.loads(request(BOARDS[name],16000000))
        jobs=data["hackathons"] if name=="Devpost" else data if isinstance(data,list) else data["jobs"]
        rows=[]
        for job in jobs:
            try:
                item=event(job) if name=="Devpost" else posting(name,job)
                if item and current(item) and allowed(item["Link"]):
                    rows.append(item)
            except (TypeError,ValueError,KeyError,AttributeError):
                continue
        rows.sort(key=lambda x:(x["Type"]=="Jobs", x.get("MinimumYears",0)))
        return rows[:10]
    except Exception as exc:
        logging.warning("Opportunity source %s unavailable (%s)",name,type(exc).__name__)
        return []


def collect():
    with ThreadPoolExecutor(max_workers=4) as pool:
        groups=list(pool.map(candidates,BOARDS))
        pending={item["Link"]:item for group in groups for item in group}
        verified={}
        for row in pool.map(verify,pending.values()):
            if row:
                place=normalize(row["Location"].split(",")[0]).replace("bangalore","bengaluru")
                role=normalize(row["Title"]).replace("bangalore","bengaluru")
                if place and role.endswith(" "+place):
                    role=role[:-len(place)].strip()
                identity=(normalize(row["Company"]),role,place)
                verified.setdefault(identity,row)
        return list(verified.values())


def snapshot(db):
    record=db.execute("SELECT attempted,updated,failed,payload FROM feed_cache WHERE name=?",(KEY,)).fetchone()
    if not record or os.getenv("LIVE_UPDATES","1")=="0":
        return {"items":[],"checking":False,"verified":None}
    attempt,updated,failed,payload=record
    now=time.time()
    items=[x for x in json.loads(payload) if current(x) and
           now-datetime.fromisoformat(x["Verified"]).timestamp()<TTL+180]
    return dict(items=items,verified=timestamp(updated),checking=not failed and attempt>(updated or 0) and now-attempt<COOLDOWN,
                failed=bool(failed),attempted=timestamp(attempt))


def refresh(path, manual=False):
    if os.getenv("LIVE_UPDATES","1")=="0":
        return False
    now=int(time.time())
    with closing(sqlite3.connect(path,timeout=10)) as db,db:
        db.execute("BEGIN IMMEDIATE")
        row=db.execute("SELECT attempted,failed FROM feed_cache WHERE name=?",(KEY,)).fetchone()
        if row and now-row[0]<(COOLDOWN if manual or row[1] else TTL):
            return False
        db.execute("INSERT INTO feed_cache(name,attempted) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET attempted=excluded.attempted,failed=0",(KEY,now))
    def run():
        try:
            rows=collect()
        except Exception:
            logging.exception("Could not check opportunities")
            rows=[]
        with closing(sqlite3.connect(path,timeout=10)) as db,db:
            db.execute("UPDATE feed_cache SET payload=?,updated=COALESCE(?,updated),failed=? WHERE name=? AND attempted=?",
                       (json.dumps(rows),int(time.time()) if rows else None,int(not rows),KEY,now))
    threading.Thread(target=run,daemon=True,name="opportunity-verification").start()
    return True
