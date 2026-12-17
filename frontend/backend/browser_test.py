import tempfile, os, threading, subprocess
from pathlib import Path
from werkzeug.serving import make_server
with tempfile.TemporaryDirectory() as folder:
    os.environ.update(DATABASE_PATH=str(Path(folder)/'test.sqlite'),AI_KEY='',CAREER_FEED='',HTTPS_ONLY='0')
    import json,datetime
    from unittest.mock import patch
    records=[]
    for i in range(4):
        records.append(dict(Title='Test listing',Type='Jobs',Link=f'https://example.org/{i}',Skills='Python',Source='Browser fixture',Posted=(datetime.date.today()-datetime.timedelta(days=i*30)).isoformat()))
    records.extend([
        dict(Title="Test internship",Type="Internships",Skills="Python,SQL",Link="https://example.org/intern",Source="Browser fixture",Posted=datetime.date.today().isoformat(),Location="Pune"),
        dict(Title="Alternative placement",Type="Internships",Skills="Java",Link="https://example.org/alternative",Source="Browser fixture")
    ])
    feed=Path(folder)/'test.json'
    feed.write_text(json.dumps(records))
    os.environ.update(CAREER_FEED=str(feed),AI_PROVIDER='openai',AI_DAILY_LIMIT='100',AI_KEY='mock',AI_MODEL='mock')
    from app import app
    from live import timestamp, SOURCES
    import sqlite3
    with sqlite3.connect(app.config["DATABASE"]) as cache:
        cache.executemany("INSERT INTO feed_cache(name, attempted) VALUES (?, 1)", [(name,) for name in SOURCES])
    cache.close()
    import time
    def fixture_opportunities(db):
        stamp=timestamp(time.time())
        return dict(items=[{**x,"Verified":stamp} for x in records],verified=stamp,checking=False)
    patch("opportunities.snapshot",side_effect=fixture_opportunities).start()
    patch("opportunities.refresh",return_value=False).start()
    import io
    def fake_provider(*args,**kwargs):
        if args[0].full_url.endswith("/models/mock"):
            return io.BytesIO(b'{"id":"mock"}')
        return io.BytesIO(json.dumps(dict(choices=[dict(message=dict(content='Test response'))])).encode())
    patch('mentor.urllib.request.urlopen',side_effect=fake_provider).start()
    mailbox=Path(folder)/"reset-test.txt"
    def capture_code(address, code):
        assert address=="student@example.org"
        mailbox.write_text(code,encoding="ascii")
    patch("recovery.configured",return_value=True).start()
    patch("recovery.deliver",side_effect=capture_code).start()
    from test_pdf import pdf
    file=Path(folder)/'test.pdf'
    file.write_bytes(pdf().read())
    (Path(folder)/"replacement.pdf").write_bytes(pdf(b"Python, Flask, Git, JavaScript " + b" ".join(b"word%d"%i for i in range(110))).read())
    server=make_server('127.0.0.1',0,app)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        subprocess.run(['node','browser.mjs',str(server.server_port),str(file),str(mailbox)],check=True,cwd=Path(__file__).resolve().parents[1])
    finally:
        server.shutdown()
