"""Run both real web apps against a disposable local FastAPI/PostgreSQL stack."""
import os
from pathlib import Path
import secrets
import subprocess as sp
import sys
import tempfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
BACKEND = Path(os.getenv("BACKEND_ROOT", ROOT / "../../relay-crm-backend")).resolve()
PG = Path(os.getenv("POSTGRES_BIN", "C:/Program Files/PostgreSQL/18/bin"))
BOOTSTRAP = """
from app.core.security import password
from app.core.db import database
from contextlib import contextmanager
import os

with contextmanager(database)() as db:
    db("INSERT INTO users(name,email,role,password) VALUES ('Administrator','admin@example.org','admin',%s)",
       password(os.environ['QA_SECRET']))
"""


def verify(tmp):
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("SMTP_", "PG", "DATABASE_URL", "DEBUG", "PWDEBUG"))}
    env.update(
        PGHOST="127.0.0.1", PGUSER="postgres", PGDATABASE="postgres", PGPORT="18423",
        PGPASSWORD=secrets.token_urlsafe(32), QA_SECRET=secrets.token_urlsafe(25),
        APP_ORIGIN="http://127.0.0.1:18422", ADMIN_ORIGIN="http://127.0.0.1:18420",
        AGENT_ORIGIN="http://127.0.0.1:18421", COOKIE_SECURE="false",
        PYTHONDONTWRITEBYTECODE="1",
    )
    env["ALLOWED_ORIGINS"] = env["ADMIN_ORIGIN"] + "," + env["AGENT_ORIGIN"]

    def run(*args, **kwargs):
        sp.run(args, env=env, check=True, **kwargs)

    data = tmp / "db"
    pw = tmp / "dbpw"
    pw.write_text(env["PGPASSWORD"])
    run(PG / "initdb.exe", "-U", "postgres", "-A", "scram-sha-256",
        "--pwfile=" + str(pw), "-D", data, "--locale=C", "-E", "UTF8", stdout=sp.DEVNULL)
    pw.unlink()
    ctl = [PG / "pg_ctl.exe", "-D", data, "-w"]
    run(*ctl, "-l", tmp / "pg.log", "-o", "-h 127.0.0.1 -p 18423", "start")
    server = None
    try:
        run(sys.executable, "-m", "app.migrate", cwd=BACKEND)
        run(sys.executable, "-c", BOOTSTRAP, cwd=BACKEND)
        server = sp.Popen(
            [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
             "--port", "18422", "--no-access-log"], env=env, cwd=BACKEND,
        )
        for _ in range(50):
            if server.poll() is not None:
                raise RuntimeError("API stopped")
            try:
                urllib.request.urlopen(env["APP_ORIGIN"] + "/api/ready", timeout=1).close()
                break
            except OSError:
                time.sleep(0.2)
        else:
            raise RuntimeError("API not ready")
        run("node", "tests/password.integration.mjs", cwd=ROOT)
    finally:
        if server:
            server.terminate()
            server.wait()
        run(*ctl, "stop", "-m", "fast")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="nexity-qa-") as folder:
        verify(Path(folder))
