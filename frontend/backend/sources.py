import json
import os
import time
from pathlib import Path
from datetime import date, datetime, timezone
from urllib.parse import urlsplit
from accounts import api, limit
from flask import g, current_app
import opportunities
import storage
from contextlib import closing
import live

_cache = {}
_refresh = 0


def imported():
    global _cache, _refresh
    path=os.getenv("CAREER_FEED")
    if not path:
        return {"items":[], "status":"Directory only"}
    if time.monotonic() >= _refresh:
        _refresh=time.monotonic()+max(60,int(os.getenv("REFRESH_SECONDS","900")))
        try:
            file=Path(path)
            if file.stat().st_size>3000000:
                raise ValueError()
            data=json.loads(file.read_text(encoding="utf8"))
            if not isinstance(data,list):
                raise ValueError()
            items={}
            for row in data:
                if not isinstance(row,dict) or not all(isinstance(v,str) for v in row.values()):
                    raise ValueError()
                if row["Type"] not in ("Jobs","Internships","Hackathons") or not row["Title"] or not row["Source"]:
                    raise ValueError()
                url=urlsplit(row["Link"])
                if url.scheme!="https" or not url.hostname or url.username:
                    raise ValueError()
                for field in ["Posted","Deadline"]:
                    if row.get(field):
                        date.fromisoformat(row[field])
                items[row["Link"]]=row
            _cache=dict(items=list(items.values()),status="Operator import",updated=datetime.now(timezone.utc).isoformat())
        except (OSError,ValueError,KeyError):
            _cache={**_cache,"status":"Import unavailable. Showing cached records if available."}
    return _cache


@api.get("/sources")
def sources():
    local=imported()
    with closing(storage.local(current_app.config["DATABASE"])) as cache:
        verified=opportunities.snapshot(cache)
        data=live.read(cache) if os.getenv("LIVE_UPDATES","1")!="0" else {"items":[],"news":[],"registry":[]}
    items={r["Link"]:r for r in data["items"]}
    for item in local.get("items",[]):
        items[item["Link"]]=item
    data.update(opportunities=verified,items=list(items.values()),status=local["status"],updated=local.get("updated"))
    return data

@api.post("/opportunities/refresh")
def refresh_opportunities():
    limit("opportunities"+str(g.user["id"]), 12, 300)
    accepted=opportunities.refresh(current_app.config["DATABASE"],manual=True)
    return {"started":accepted, "enabled":os.getenv("LIVE_UPDATES","1")!="0"}
