#!/usr/bin/env bash
# Start FustatAI: the service and the web app together. Ctrl+C stops both. Run ./setup.sh once before.
set -euo pipefail
cd "$(dirname "$0")"

URL="http://localhost:3000"
API=""
WEB=""

stop() { printf '%s\n' "$1" >&2; exit 1; }
port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
running() { kill -0 "$API" 2>/dev/null && kill -0 "$WEB" 2>/dev/null; }

open_browser() {
  if [ "$(uname)" = Darwin ]; then open "$URL"
  elif command -v wslview >/dev/null; then wslview "$URL"
  elif command -v explorer.exe >/dev/null; then explorer.exe "$URL"   # Linux inside Windows (WSL)
  elif [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v xdg-open >/dev/null; then xdg-open "$URL"
  fi >/dev/null 2>&1 || true
}

# Each part runs in its own process group, so this also stops the programs that uv and npm started.
stop_both() {
  trap '' INT TERM HUP
  trap - EXIT
  [ -n "$API$WEB" ] || return 0
  printf '\nStopping FustatAI...\n'
  for signal in TERM KILL; do
    for group in $API $WEB; do kill -"$signal" -- "-$group" 2>/dev/null || true; done
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      left=""
      for group in $API $WEB; do kill -0 -- "-$group" 2>/dev/null && left=yes; done
      [ -n "$left" ] || return 0
      sleep 0.5
    done
  done
}

if [ ! -f src/orchestrator/.env ] || [ ! -d src/orchestrator/.venv ] || [ ! -d src/web/node_modules ]; then
  stop "FustatAI isn't set up yet. Run ./setup.sh first."
fi
for port in 8000 3000; do
  if port_open "$port"; then
    stop "Port $port is in use, maybe by FustatAI in another terminal. Stop that first. To see what it is: lsof -i :$port"
  fi
done
(cd src/orchestrator && uv run scripts/setup_database.py --check)

trap stop_both EXIT
trap 'stop_both; exit 0' INT TERM HUP
set -m   # gives each part its own process group
(cd src/orchestrator && exec uv run run.py) </dev/null &
API=$!
(cd src/web && exec npm run dev) </dev/null &
WEB=$!
set +m

while running && ! { port_open 8000 && port_open 3000; }; do sleep 0.5; done
if running; then
  printf '\nFustatAI is running at %s\nPress Ctrl+C to stop it.\n\n' "$URL"
  open_browser
fi
while running; do sleep 1; done
stop_both
stop "One part of FustatAI stopped by itself, so the other was stopped too. The reason is in the lines above."
