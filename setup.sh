#!/usr/bin/env bash
# Set up FustatAI on Mac or Linux: ./setup.sh, then ./start.sh.
# Safe to run again, also after an update: it keeps your settings, your secrets and your data.
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\n==> %s\n' "$1"; }
stop() { printf '\n%s\n' "$1" >&2; exit 1; }
port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

say "Checking what this computer has"
missing=""
command -v uv >/dev/null || missing="$missing
  - uv (runs the Python part): https://docs.astral.sh/uv/getting-started/installation/"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  missing="$missing
  - Node.js 22 or newer: https://nodejs.org/en/download"
elif [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  missing="$missing
  - Node.js 22 or newer (you have $(node -v)): https://nodejs.org/en/download"
fi
[ -z "$missing" ] || stop "Install these first, open a new terminal, then run ./setup.sh again:
$missing"

# Changing the database under a running service would break it.
if port_open 8000; then
  stop "Something is running on port 8000. If it's FustatAI, stop it with Ctrl+C in its terminal, then run ./setup.sh again."
fi

if ! (cd src/orchestrator && UV_PYTHON_DOWNLOADS=never uv python find >/dev/null 2>&1); then
  printf 'Python 3.13 is missing. uv can download it for you, apart from any Python you have. Download it? [Y/n] '
  read -r answer || answer=n
  case "$answer" in
    [nN]*) stop "Install Python 3.13 (https://www.python.org/downloads/), then run ./setup.sh again." ;;
  esac
  uv python install 3.13
fi
echo "Everything is here."

unfinished="Setup didn't finish. Run ./setup.sh again when you're ready, and it picks up where it stopped."
trap 'printf "\n%s\n" "$unfinished" >&2' ERR

say "Installing the service (src/orchestrator)"
cd src/orchestrator
uv sync --locked

say "Preparing the database"
uv run scripts/setup_database.py
uv run alembic upgrade head
uv run scripts/seed.py --first-time
cd ../..

say "Installing the web app (src/web)"
cd src/web
[ -f .env.local ] || cp .env.example .env.local
npm ci --no-audit --no-fund --loglevel=error
cd ../..

say "FustatAI is ready. Start it with ./start.sh"
echo "Sign in with username demo and password demo, unless you changed it."
