"""Fetch public feeds into an isolated test database. No student data is involved."""
import sqlite3
import tempfile
from pathlib import Path
import live

with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)/"check.sqlite"
    db = sqlite3.connect(path)
    db.row_factory=sqlite3.Row
    db.executescript(Path(__file__).with_name("003.sql").read_text())
    live.refresh(path)
    result=live.read(db)
    print([(r["name"],r["status"]) for r in result["registry"]])
    print("Listings",len(result["items"]),"Internships",sum(r["Type"]=="Internships" for r in result["items"]),"Updates",len(result["news"]))
    db.close()
