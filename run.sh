#!/usr/bin/env bash
#
# Relay — one-stop run script.
#
#   ./run.sh setup                    Install deps for the recorder app + analysis service
#   ./run.sh record                   Launch the capture app (Electron overlay, dev mode)
#   ./run.sh harness                  Offline demo: score the Phase-2 pipeline on the sample session
#   ./run.sh demo                     Seed a throwaway DB and analyze it (mock, no capture app needed)
#   ./run.sh analyze [db] [session]   Analyze a recorder DB with the REAL VLM (claude -p) →
#                                     SOPs + a living job-process handbook + SQLite catalog
#   ./run.sh analyze:mock [db] [...]  Same, offline mock (compare against the VLM)
#   ./run.sh teach [query]            Teacher recalls a catalogued job-process handbook
#
# Phase-1 acquisition stays 100% local/offline. Phase-2 analysis defaults to the offline mock
# (no API key); `analyze` switches to the real Claude CLI behind the ModelProvider seam.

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

usage() {
  cat >&2 <<'EOF'
Relay — one-stop run script.

  ./run.sh setup                    Install deps for the recorder app + analysis service
  ./run.sh record                   Launch the capture app (Electron overlay, dev mode)
  ./run.sh video <file> [--fps N]   Ingest a screen-recording video → recorder DB (then analyze)
  ./run.sh harness                  Offline mock: score the Phase-2 pipeline on the sample session
  ./run.sh demo                     Seed a throwaway DB and analyze it (mock, no capture app needed)
  ./run.sh analyze [db] [session]   Analyze a recorder DB with the REAL VLM (claude -p)
  ./run.sh analyze:mock [db] [...]  Same, offline mock (compare against the VLM)
  ./run.sh teach [query]            Teacher recalls a catalogued job-process handbook
EOF
}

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
  info "Launching the capture overlay (grant screen-recording permission on first run if prompted)..."
  (cd "$RECORDER" && npm run dev)
}

cmd_harness() {
  ensure_deps "$ANALYSIS"
  (cd "$ANALYSIS" && RELAY_MODEL_PROVIDER=mock npm run harness)
}

cmd_demo() {
  ensure_deps "$ANALYSIS"
  local db="/tmp/relay-demo/recorder.db"
  info "Seeding a throwaway recorder DB at ${db}..."
  (cd "$ANALYSIS" && npx tsx scripts/seed-test-db.ts "$db")
  (cd "$ANALYSIS" && RELAY_MODEL_PROVIDER=mock npm run analyze -- "$db")
}

# provider = mock|claude-cli (passed as $1), then [db] [session]
cmd_analyze() {
  ensure_deps "$ANALYSIS"
  local provider="$1"; shift
  local db="${1:-$DEFAULT_DB}"
  local session="${2:-}"
  if [ ! -f "$db" ]; then
    err "No recorder DB at: $db"
    err "Run './run.sh record' and capture a session first, or pass a DB path:"
    err "    ./run.sh analyze /path/to/recorder.db [sessionId]"
    exit 1
  fi
  info "Analyzing ${db} ${session:+(session ${session})} with provider=${provider}..."
  if [ -n "$session" ]; then
    (cd "$ANALYSIS" && RELAY_MODEL_PROVIDER="$provider" npm run analyze -- "$db" "$session")
  else
    (cd "$ANALYSIS" && RELAY_MODEL_PROVIDER="$provider" npm run analyze -- "$db")
  fi
}

cmd_video() {
  ensure_deps "$ANALYSIS"
  local video="${1:-}"
  if [ -z "$video" ] || [ ! -f "$video" ]; then
    err "usage: ./run.sh video <video-file> [--fps N] [--out db] [--session id]"
    exit 1
  fi
  shift
  (cd "$ANALYSIS" && npx tsx scripts/ingest-video.ts "$video" "$@")
}

cmd_teach() {
  ensure_deps "$ANALYSIS"
  (cd "$ANALYSIS" && npx tsx src/cli.ts teach "$@")
}

main() {
  local sub="${1:-}"
  shift || true
  case "$sub" in
    setup)        cmd_setup ;;
    record)       cmd_record ;;
    video)        cmd_video "$@" ;;
    harness)      cmd_harness ;;
    demo)         cmd_demo ;;
    analyze)      cmd_analyze "${RELAY_MODEL_PROVIDER:-claude-cli}" "$@" ;;
    analyze:mock) cmd_analyze mock "$@" ;;
    teach)        cmd_teach "$@" ;;
    ""|-h|--help|help)
      usage ;;
    *)
      err "Unknown command: $sub"
      usage
      exit 1 ;;
  esac
}

main "$@"
