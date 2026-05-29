# Relay Recorder — Phase 1 (acquisition pipeline)

Cross-platform Electron overlay that captures an employee's on-screen workflow and turns
it into a structured, **local** dataset for knowledge transfer. This app implements
**only the acquisition + structuring pipeline** (the Phase-2 AI exploitation layer consumes
the `CaptureEvent` contract but is out of scope here).

> Self-contained: once built, the user double-clicks the installer — no Python, no runtime,
> no external services. OCR runs offline from a bundled model.

## What it does

```
Electron main process
 ├─ CaptureService   desktopCapturer @ ~1 fps + perceptual-hash (dHash) frame diff
 ├─ OcrPipeline      worker thread (tesseract.js) — never blocks the UI/IPC loop
 └─ Store            better-sqlite3 (metadata/OCR) + frame PNGs on disk
Renderer (React + Tailwind)
 └─ Overlay          transparent, frameless, always-on-top
                     consent screen · recording indicator · pause · annotation panel
```

Every retained frame becomes a `CaptureEvent` (see [`shared/types.ts`](shared/types.ts)) —
the pivot contract shared by main, the OCR worker, and the renderer.

## Tech stack

Electron 42 · electron-vite 5 · React 19 · Vite 7 · TypeScript 6 · Tailwind CSS 4 ·
better-sqlite3 · tesseract.js · electron-builder (dmg + nsis).

## Prerequisites

- **Node.js ≥ 20** (22 LTS recommended) and a C/C++ toolchain (for `better-sqlite3`):
  - macOS: Xcode Command Line Tools
  - Windows: "Desktop development with C++" (Visual Studio Build Tools)
  - Linux (dev only): `build-essential python3`

## Setup & run

```bash
cd apps/recorder
npm install            # installs deps; postinstall rebuilds native modules for Electron
npm run fetch:ocr-data # downloads the bundled English OCR model (offline OCR)
npm run dev            # launches the overlay with HMR
```

> On macOS the OS will prompt for **Screen Recording** permission on first capture.
> Grant it in System Settings → Privacy & Security → Screen Recording.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Run the app (main + preload + renderer) with HMR |
| `npm run build` | Type-agnostic production build into `out/` |
| `npm run typecheck` | `tsc --noEmit` for both the node and web projects |
| `npm run fetch:ocr-data` | Vendor `eng.traineddata.gz` into `resources/tessdata/` |
| `npm run dist:mac` / `dist:win` | Build the installer (`release/`) |
| `npm run pack:dir` | Unpacked build for quick local inspection |

## Where data lives

All local, never networked:

- SQLite DB → `<userData>/data/recorder.db`
- Frame PNGs → `<userData>/data/frames/<sessionId>/<frameId>.png`
- Settings/consent → `<userData>/recorder-settings.json`

(`<userData>` is the OS per-app data dir, e.g. `~/Library/Application Support/Relay Recorder`
on macOS, `%APPDATA%/Relay Recorder` on Windows.)

## Privacy / consent

- Explicit consent screen before any capture.
- Visible recording indicator (red pulsing dot) + always-available Pause/Stop.
- Sensitive-app exclusion list (password managers, banking) — editable in the overlay.
- 100% local in Phase 1: nothing is sent over the network.

## SQLite schema

`session` → `frame` → (`ocr_block`, `annotation`). See [`electron/services/Store.ts`](electron/services/Store.ts).
