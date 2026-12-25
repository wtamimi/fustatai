"""Find or create the database, and save its login in .env. Used by setup.sh and start.sh in the root folder.

    uv run scripts/setup_database.py           asks for the login the first time, creates the database if needed
    uv run scripts/setup_database.py --check   asks nothing, only makes sure that the service can start
"""
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import time
from getpass import getpass
from pathlib import Path

import psycopg
from alembic.script import ScriptDirectory
from psycopg import sql

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT))

from src.core.config import settings  # noqa: E402

ENV_FILE = ROOT / ".env"
CONTAINER = "fustatai-db"  # also the name of the volume that keeps its data
IMAGE = "postgres:16"


def saved_login() -> dict:
    return {"host": settings.db_host, "port": settings.db_port, "user": settings.db_user, "password": settings.db_password}


def connect(login: dict, database: str) -> psycopg.Connection:
    return psycopg.connect(**login, dbname=database, connect_timeout=5, autocommit=True)


def reason(error: Exception) -> str:
    """The server's own words, without the address that psycopg puts before them."""
    return str(error).strip().splitlines()[0].split("FATAL:")[-1].strip()


def answers(host: str, port: str) -> bool:
    try:
        socket.create_connection((host, int(port)), timeout=5).close()
        return True
    except (OSError, ValueError):
        return False


def open_database(login: dict) -> psycopg.Connection:
    """Connect to FustatAI's database, and create it first if the server doesn't have it."""
    try:
        return connect(login, settings.db_name)
    except psycopg.OperationalError:
        with connect(login, "postgres") as server:  # a wrong login fails here too
            if server.execute("SELECT 1 FROM pg_database WHERE datname = %s", [settings.db_name]).fetchone():
                raise
            try:
                server.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(settings.db_name)))
            except psycopg.errors.InsufficientPrivilege:
                sys.exit(f"{login['user']} may not create databases. Create one named {settings.db_name} "
                         "that it owns, then run ./setup.sh again.")
        print(f"Created the database {settings.db_name}.")
        return connect(login, settings.db_name)


# --- The first time -----------------------------------------------------------------------------

def ask(question: str, default: str) -> str:
    return input(f"  {question} [{default}]: ").strip() or default


def ask_login(login: dict) -> dict:
    if sys.platform == "darwin":
        print("  With PostgreSQL from Homebrew, the user is your Mac user name and the password is empty.")
    return {"host": ask("Host", login["host"]), "port": ask("Port", login["port"]), "user": ask("User", login["user"]),
            "password": getpass("  Password (hidden while you type): ")}


def ask_until_it_works(login: dict) -> tuple[dict, psycopg.Connection]:
    while True:
        login = ask_login(login)
        try:
            return login, open_database(login)
        except psycopg.Error as error:
            print(f"\nThat didn't work: {reason(error)}")
            if sys.platform.startswith("linux"):
                print("A new PostgreSQL on Linux has no password yet. This sets one, in another terminal:\n"
                      "  sudo -u postgres psql -c '\\password postgres'")
            print("Try again, or press Ctrl+C to leave.\n")


def first_login() -> tuple[dict, psycopg.Connection]:
    installed = answers(settings.db_host, settings.db_port)
    docker = docker_works()
    if not installed and not docker:
        print(f"\nFustatAI needs PostgreSQL 16 or newer, and nothing answers at {settings.db_host}:{settings.db_port}.\n"
              "  - Install or start PostgreSQL: https://www.postgresql.org/download/\n"
              "  - Or start Docker, and setup can run PostgreSQL there: https://docs.docker.com/get-started/get-docker/\n"
              "Then run ./setup.sh again. If your PostgreSQL has another address, enter it now.\n")
    elif docker:
        print("\nFustatAI keeps its data in PostgreSQL. Which one should it use?\n"
              f"  1. One you already have{'' if installed else f' (nothing answers at {settings.db_host}:{settings.db_port})'}\n"
              f"  2. A new one in Docker, only for FustatAI (downloads the official {IMAGE} image)\n")
        if ask("1 or 2", "1" if installed else "2") == "2":
            login = docker_login()
            return login, open_database(login)
    print("The login of your PostgreSQL. Press Enter to keep what is in brackets.")
    return ask_until_it_works(saved_login())


def save_login(login: dict) -> None:
    """Change only the DB_ lines of .env, which starts as a copy of .env.example."""
    text = (ENV_FILE if ENV_FILE.exists() else ROOT / ".env.example").read_text()
    for name, value in login.items():
        quoted = value.replace("\\", "\\\\").replace("'", "\\'")
        line = f"DB_{name.upper()}='{quoted}'"
        text, found = re.subn(rf"^DB_{name.upper()}=.*$", lambda _: line, text, flags=re.MULTILINE)
        if not found:
            text = f"{text.rstrip()}\n{line}\n"
    draft = ENV_FILE.with_name(".env.new")
    draft.touch(mode=0o600)
    draft.write_text(text)
    os.replace(draft, ENV_FILE)
    print("Saved the login in src/orchestrator/.env.")


# --- PostgreSQL in Docker -----------------------------------------------------------------------

def docker(*args: str, **options) -> subprocess.CompletedProcess:
    return subprocess.run(["docker", *args], capture_output=True, text=True, **options)


def docker_works() -> bool:
    return shutil.which("docker") is not None and docker("info").returncode == 0


def container_exists() -> bool:
    return docker("container", "inspect", CONTAINER).returncode == 0


def docker_login() -> dict:
    created = not container_exists()
    if created:
        port = next(port for port in range(5432, 5500) if not answers("127.0.0.1", str(port)))
        print(f"Starting PostgreSQL in Docker, as {CONTAINER}...")
        started = subprocess.run(
            ["docker", "run", "--detach", "--name", CONTAINER, "--restart", "unless-stopped", "--env", "POSTGRES_PASSWORD",
             "--publish", f"127.0.0.1:{port}:5432", "--volume", f"{CONTAINER}:/var/lib/postgresql/data", IMAGE],
            env={**os.environ, "POSTGRES_PASSWORD": secrets.token_hex(16)}, stdout=subprocess.DEVNULL)
        if started.returncode:
            sys.exit("Docker couldn't start PostgreSQL. The reason is above.")
    else:
        docker("start", CONTAINER)
    wait_for_container()
    password = docker("exec", CONTAINER, "printenv", "POSTGRES_PASSWORD", check=True).stdout.strip()
    if created:  # a volume that outlived its container still has the old password
        docker("exec", CONTAINER, "psql", "-U", "postgres", "-c", f"ALTER USER postgres PASSWORD '{password}'", check=True)
    port = docker("port", CONTAINER, "5432", check=True).stdout.splitlines()[0].rsplit(":", 1)[1]
    return {"host": "127.0.0.1", "port": port, "user": "postgres", "password": password}


def wait_for_container() -> None:
    for _ in range(60):
        if docker("exec", CONTAINER, "pg_isready", "-h", "127.0.0.1", "-U", "postgres").returncode == 0:
            return
        time.sleep(1)
    sys.exit(f"PostgreSQL in Docker didn't start. To see why: docker logs {CONTAINER}")


# --- Every time ---------------------------------------------------------------------------------

def wake_container() -> None:
    """Start FustatAI's own container if the saved login points to it and it was stopped."""
    if answers(settings.db_host, settings.db_port) or not docker_works() or not container_exists():
        return
    binding = docker("container", "inspect", "--format", '{{(index (index .HostConfig.PortBindings "5432/tcp") 0).HostPort}}', CONTAINER)
    if settings.db_host == "127.0.0.1" and binding.stdout.strip() == settings.db_port:
        print(f"Starting PostgreSQL in Docker ({CONTAINER})...")
        docker("start", CONTAINER)
        wait_for_container()


def versions(database: psycopg.Connection) -> tuple[str | None, str]:
    """The version of the tables, None in a new database, and the one this code needs."""
    needed = ScriptDirectory(str(ROOT / "migrations")).get_current_head()
    if database.execute("SELECT to_regclass('public.alembic_version')").fetchone()[0] is None:
        return None, needed
    row = database.execute("SELECT version_num FROM public.alembic_version").fetchone()
    return row and row[0], needed


def not_answering() -> str:
    return (f"PostgreSQL doesn't answer at {settings.db_host}:{settings.db_port}. Start it, or Docker if it runs there, and try again.\n"
            "If it moved, change the DB_ lines in src/orchestrator/.env.")


def check() -> None:
    wake_container()
    if not answers(settings.db_host, settings.db_port):
        sys.exit(not_answering())
    try:
        with connect(saved_login(), settings.db_name) as database:
            current, needed = versions(database)
    except psycopg.Error as error:
        sys.exit(f"The database refused the login in src/orchestrator/.env: {reason(error)}\nRun ./setup.sh to correct it.")
    if current != needed:
        sys.exit("The database doesn't match this version of FustatAI. Run ./setup.sh to update it.")


def setup() -> None:
    login = saved_login()
    if not ENV_FILE.exists():
        login, database = first_login()
        save_login(login)
    else:
        wake_container()
        if not answers(settings.db_host, settings.db_port):
            sys.exit(not_answering())
        try:
            database = open_database(login)
        except psycopg.Error as error:
            print(f"The database refused the login in src/orchestrator/.env: {reason(error)}\nEnter it again.")
            login, database = ask_until_it_works(login)
            save_login(login)

    with database:
        if database.info.server_version < 160000:
            print(f"Your PostgreSQL is version {database.info.server_version // 10000}. FustatAI is tested with 16 and newer.")
        current, needed = versions(database)
    print(f"Using the database {settings.db_name} at {login['host']}:{login['port']}.")
    if current and current != needed:
        print("\nIt holds data from an earlier version of FustatAI. The update keeps your data, but a request that waits\n"
              "in a team chat may not be answerable after it. Answer those first, in the version you had.\n"
              "More on updates: docs/install/SETUP.md")
        if not ask("Update the database now? y or n", "y").lower().startswith("y"):
            sys.exit("Nothing was changed in the database. Run ./setup.sh again when you are ready.")


if __name__ == "__main__":
    try:
        check() if "--check" in sys.argv[1:] else setup()
    except EOFError:
        sys.exit("\nSetup has a question. Run ./setup.sh in a terminal.")
    except KeyboardInterrupt:
        sys.exit("\nStopped.")
