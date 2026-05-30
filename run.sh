#!/usr/bin/env bash
#
# Relay — one-stop run script.
#
#   ./run.sh setup            Install deps for the recorder app + analysis service
#   ./run.sh record           Launch the capture app (Electron overlay, dev mode)
#   ./run.sh harness          Offline demo: score the Phase-2 pipeline on the sample session
#   ./run.sh demo             Seed a throwaway DB and analyze it (no capture app needed)
#   ./run.sh analyze [db] [session]
#                             Analyze a real recorder DB → SOPs into DB + catalog JSON.
#                             Defaults to the recorder's local DB if no path is given.
#
# Phase-1 acquisition stays 100% local/offline. Phase-2 analysis runs against the offline
# mock model by default (no API key); real Claude drops in behind the ModelProvider seam.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RECORDER="$ROOT/apps/recorder"
ANALYSIS="$ROOT/services/analysis"

# Default location of the recorder's SQLite DB (Electron userData dir).
case "$(uname -s)" in
  Darwin) DEFAULT_DB="$HOME/Library/Application Support/@relay/recorder/data/recorder.db" ;;
  Linux)  DEFAULT_DB="$HOME/.config/@relay/recorder/data/recorder.db" ;;
  *)      DEFAULT_DB="$HOME/AppData/Roaming/@relay/recorder/data/recorder.db" ;;  # Windows (Git Bash)
esac

info() { printf '\033[1;36m▶ %s\033[0m\n' "$*"; }
err()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; }

ensure_deps() {
  local dir="$1"
  if [ ! -d "$dir/node_modules" ]; then
    info "Installing dependencies in $(basename "$dir")..."
    (cd "$dir" && npm install)
  fi
}

cmd_setup() {
  ensure_deps "$RECORDER"
  ensure_deps "$ANALYSIS"
  if [ ! -f "$RECORDER/resources/tessdata/eng.traineddata.gz" ]; then
    info "Fetching OCR model..."
    (cd "$RECORDER" && npm run fetch:ocr-data)
  fi
  info "Setup complete."
}

cmd_record() {
  ensure_deps "$RECORDER"
  info "Launching the capture overlay (grant macOS Screen Recording on first run)..."
  (cd "$RECORDER" && npm run dev)
}

cmd_harness() {
  ensure_deps "$ANALYSIS"
  (cd "$ANALYSIS" && npm run harness)
}

cmd_demo() {
  ensure_deps "$ANALYSIS"
  local db="/tmp/relay-demo/recorder.db"
  info "Seeding a throwaway recorder DB at ${db}..."
  (cd "$ANALYSIS" && npx tsx scripts/seed-test-db.ts "$db")
  (cd "$ANALYSIS" && npm run analyze -- "$db")
}

cmd_analyze() {
  ensure_deps "$ANALYSIS"
  local db="${1:-$DEFAULT_DB}"
  local session="${2:-}"
  if [ ! -f "$db" ]; then
    err "No recorder DB at: $db"
    err "Run './run.sh record' and capture a session first, or pass a DB path:"
    err "    ./run.sh analyze /path/to/recorder.db [sessionId]"
    exit 1
  fi
  info "Analyzing ${db} ${session:+(session ${session})}..."
  if [ -n "$session" ]; then
    (cd "$ANALYSIS" && npm run analyze -- "$db" "$session")
  else
    (cd "$ANALYSIS" && npm run analyze -- "$db")
  fi
}

main() {
  local sub="${1:-}"
  shift || true
  case "$sub" in
    setup)   cmd_setup ;;
    record)  cmd_record ;;
    harness) cmd_harness ;;
    demo)    cmd_demo ;;
    analyze) cmd_analyze "$@" ;;
    ""|-h|--help|help)
      sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      ;;
    *)
      err "Unknown command: $sub"
      sed -n '2,14p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 1
      ;;
  esac
}

main "$@"
