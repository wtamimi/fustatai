#!/usr/bin/env bash
# Start the orchestration service and the web app for local development. Ctrl+C stops both.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

(cd "$ROOT/src/orchestrator" && uv run run.py) &
API_PID=$!
(cd "$ROOT/src/web" && npm run dev) &
WEB_PID=$!

trap 'kill $API_PID $WEB_PID 2>/dev/null' INT TERM EXIT
echo "Orchestration service: http://127.0.0.1:8000/docs"
echo "Web app:               http://localhost:3000"
wait
