"""Exercise the Docker runtime file selection locally after npm run build."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def stage():
    root = Path(__file__).resolve().parents[2]
    with tempfile.TemporaryDirectory() as folder:
        base = Path(folder)
        backend = base / "backend"
        backend.mkdir()
        runtime = (root / "Dockerfile").read_text().split("WORKDIR /app/backend\n", 1)[1]
        for line in runtime.splitlines():
            if not line.startswith("COPY "):
                continue
            _, *sources, target = line.split()
            if sources == ["--from=build", "/client/dist"] and target == "/app/dist":
                shutil.copytree(root / "frontend/dist", base / "dist")
            elif target in (".", "./"):
                for pattern in sources:
                    files = list(root.glob(pattern))
                    if not files:
                        raise FileNotFoundError(pattern)
                    for file in files:
                        shutil.copy2(file, backend)
            elif target == "/app/src/skills.json":
                (base / "src").mkdir()
                shutil.copy2(root / sources[0], base / "src/skills.json")
            else:
                raise ValueError(f"Unsupported runtime instruction {line}")
        env = dict(os.environ, DATABASE_URL="", RENDER="", DATABASE_PATH=str(base / "test.sqlite"), HTTPS_ONLY="1",
                   LIVE_UPDATES="0", PYTHONPATH="", PYTHONOPTIMIZE="")
        shutil.copy2(__file__, backend / "probe.py")
        for phase in ("register", "login"):
            subprocess.run([sys.executable, "probe.py", phase], cwd=backend,
                           env=env, check=True, timeout=30)
        snapshot = base / "snapshot.sqlite"
        restored = base / "restored.sqlite"
        for action, source, destination in (
            ("backup", env["DATABASE_PATH"], snapshot),
            ("restore", snapshot, restored),
        ):
            subprocess.run([sys.executable, "database_copy.py", action, source, destination],
                           cwd=backend, env=env, check=True, timeout=30)
        env["DATABASE_PATH"] = str(restored)
        subprocess.run([sys.executable, "probe.py", "login"], cwd=backend,
                       env=env, check=True, timeout=30)
    print("Runtime files, migrations, static assets, readiness, restart and recovery checks passed.")


def probe(phase):
    import io
    from pypdf import PdfWriter
    from wsgi import app
    client = app.test_client()
    assert client.get("/api/ready").status_code == 200
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/me").status_code == 401
    for path in ("/app.py", "/test.sqlite", "/.env", "/001.sql"):
        assert client.get(path).status_code == 404
    dist = Path(app.static_folder)
    for file in dist.rglob("*"):
        if file.is_file():
            url = "/" if file.name == "index.html" else "/" + file.relative_to(dist).as_posix()
            with client.get(url) as response:
                assert response.status_code == 200 and response.data == file.read_bytes(), url
    account = dict(email="probe@example.org", password="temporary test pass", name="Probe")
    if phase == "register":
        account["confirm"] = account["password"]
    response = client.post("/api/" + phase, base_url="https://localhost",
                           headers={"X-Career": "1"}, json=account)
    assert response.status_code == 200
    assert response.json["state"]["profile"]["Name"] == "Probe"
    for flag in ("Secure", "HttpOnly", "SameSite=Lax"):
        assert flag in response.headers["Set-Cookie"]
    assert client.get("/api/me", base_url="https://localhost").status_code == 200
    if phase == "register":
        document = PdfWriter()
        document.add_blank_page(400, 400)
        stream = io.BytesIO()
        document.write(stream)
        stream.seek(0)
        response = client.post("/api/upload-resume", base_url="https://localhost",
                               headers={"X-Career": "1"}, data={"resume": (stream, "blank.pdf")})
        assert response.status_code == 422 and "No readable text" in response.json["message"]
    app.config["DATABASE"] = str(Path.cwd() / "missing.sqlite")
    assert client.get("/api/ready").status_code == 503
    assert not Path("missing.sqlite").exists()


if __name__ == "__main__":
    if len(sys.argv) == 1:
        stage()
    else:
        probe(sys.argv[1])
