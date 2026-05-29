# PROJECT: Knowledge-Transfer AI Agent — Phase 1 (Acquisition pipeline)

> Self-contained brief meant to be executed by a Claude agent. It contains the context,
> the validated architecture, the stack, and the step-by-step execution directives, with
> no dependency on a prior conversation.

> **Implementation status:** Phase 1 is implemented in [`apps/recorder/`](../../apps/recorder).
> Built and validated 2026-05-29. See its [README](../../apps/recorder/README.md) to build/run.

## Context
A desktop application ("Cluely"-style) that captures an employee's operational know-how at
their workstation: continuous screen capture + OCR + an overlay for manual annotations.
Phase 1 goal: build ONLY the data acquisition and structuring pipeline (NOT the final AI
exploitation, which comes in Phase 2).

## Non-negotiable constraints
1. CROSS-PLATFORM: must run on macOS AND Windows.
2. SELF-CONTAINED: the user double-clicks and launches, with NOTHING else to install
   (no Python, no external runtime). Everything must be bundled in the app.
3. Architecture inspiration: open-source Cluely clones (e.g. Electron + React + Vite + TS +
   Tailwind + native modules). We reuse that kind of shell and customize the overlay +
   extraction logic.

## VALIDATED stack (100% JS/TS, all bundled)
- Desktop shell: Electron
- UI: React + Vite + TypeScript + Tailwind CSS
- Screen capture: Electron `desktopCapturer` (cross-platform; uses ScreenCaptureKit on
  macOS and the Windows API automatically)
- OCR: tesseract.js (WASM, bundled, zero external dependency) — placed behind an
  `OcrEngine` interface so a native module can be plugged in later if perf requires it
- Frame diffing: perceptual hash (e.g. a hash computed on a downscaled image, or the
  `pixelmatch` lib) so only screens that actually change get processed
- Storage: SQLite. **Note:** the validated choice was `better-sqlite3`, but it does not
  compile against Electron 42's V8, so the implementation uses **`node-sqlite3-wasm`** (a
  WASM build of SQLite, file-backed, synchronous) — same schema, behind the same `Store`
  interface, with zero native build. Frames are stored as PNG files on disk.
- IPC: internal Electron (main ↔ renderer) + a worker thread for OCR (never block the UI)
- Packaging: electron-builder → .dmg (Mac) + NSIS .exe installer (Windows), standalone

## Target architecture

```
Electron Main process
 ├─ CaptureService    : desktopCapturer, ~1 fps cadence, frame-diff → emits frames
 ├─ ExtractionWorker  : worker thread, tesseract.js OCR + parsing → produces CaptureEvent
 └─ Store             : node-sqlite3-wasm (metadata/OCR) + frames as PNG/JPEG on disk
Renderer process
 └─ Overlay UI (React) : floating, transparent, always-on-top window
                         - notes field, tags, description of the current action
                         - capture indicator (red dot), pause button
                         - pipeline status
```

## Pivot data contract (define first, shared everywhere)
```typescript
interface CaptureEvent {
  id: string;
  sessionId: string;
  timestamp: number;          // epoch ms
  screenshotPath: string;     // path of the frame file on disk
  activeApp?: string;         // foreground app name if available
  activeWindowTitle?: string;
  ocrBlocks: OcrBlock[];      // extracted text
  annotation?: Annotation;    // manual context entered by the user (optional)
}
interface OcrBlock { text: string; bbox: [number, number, number, number]; confidence: number; }
interface Annotation { note?: string; tags?: string[]; actionDescription?: string; }
```

This schema is the pivot: it makes Phase 2 (AI) independent from the rest.

## SQLite schema
- table `session`   : id, started_at, ended_at, os, device_label
- table `frame`     : id, session_id, timestamp, screenshot_path, active_app, active_window_title
- table `ocr_block` : id, frame_id, text, bbox_x, bbox_y, bbox_w, bbox_h, confidence
- table `annotation`: id, frame_id, note, tags(json), action_description, created_at

## Expected folder structure
The app lives in `apps/recorder/` within this monorepo. Layout:
```
apps/recorder/
├─ package.json
├─ electron-builder.yml         # Mac + Windows packaging config
├─ tsconfig.json
├─ electron.vite.config.ts
├─ postcss.config.mjs           # Tailwind v4 (CSS-first, no JS config needed)
├─ electron/
│  ├─ main.ts                   # main process entry, window creation
│  ├─ preload.ts                # secure contextIsolation bridge
│  ├─ services/
│  │  ├─ CaptureService.ts      # desktopCapturer + cadence + frame-diff
│  │  ├─ extraction/
│  │  │  ├─ OcrEngine.ts        # abstract interface
│  │  │  ├─ TesseractEngine.ts  # tesseract.js implementation
│  │  │  ├─ extraction.worker.ts# OCR worker thread
│  │  │  └─ OcrPipeline.ts      # worker host + bounded backpressure
│  │  └─ Store.ts               # node-sqlite3-wasm + frame writes
│  └─ ipc/channels.ts           # typed IPC channel names
├─ src/                         # renderer (React overlay)
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ Overlay.tsx
│  │  ├─ AnnotationPanel.tsx    # notes / tags / action
│  │  └─ CaptureIndicator.tsx   # red dot + pause + consent
│  └─ env.d.ts
└─ shared/
   └─ types.ts                  # data contract shared by main + renderer
```

## Privacy / consent requirements (from the skeleton onward)
- Visible indicator when capture is active (red dot in the overlay).
- Pause/Resume capture button, available at all times.
- On first launch: explicit consent screen before any capture.
- Exclusion list for sensitive apps (password managers, banking).
- Everything stays 100% local (nothing sent over the network in Phase 1).

## EXECUTION DIRECTIVES (recommended order)
1. Create the app folder. Do NOT touch other existing projects.
2. Init an Electron + Vite + React + TS project. Enable `contextIsolation: true` and a
   secure preload (no `nodeIntegration`).
3. Add Tailwind (config + CSS directives).
4. Define `shared/types.ts` FIRST (the CaptureEvent contract above).
5. Implement `Store.ts` (create tables, write frame + ocr + annotation).
6. Implement `CaptureService.ts`: capture via desktopCapturer at ~1 fps, frame-diff
   (skip if the image is nearly identical to the previous one), file save + `frame` insert.
7. Implement OCR: `OcrEngine` (interface) + `TesseractEngine` + `extraction.worker.ts`
   in a worker thread; for each retained frame → OCR → insert `ocr_block` → emit CaptureEvent.
8. Build the React overlay: transparent, frameless, always-on-top window
   (`transparent:true, frame:false, alwaysOnTop:true`), draggable; annotation panel
   (note + tags + action description) that writes into `annotation` linked to the last frame.
9. Add the capture indicator + pause button + initial consent screen.
10. Wire up electron-builder packaging (targets: dmg for mac, nsis for win).
11. Verify: `npm run dev` launches the app + overlay; frames + OCR land in the DB;
    a manual annotation is persisted and linked to a frame.

## NOT to be done in Phase 1
- No LLM calls / no AI exploitation of the data (that is Phase 2).
- No backend server and no network transmission.
- No custom native module for now (tesseract.js is enough; keep the OcrEngine interface to
  plug in native code later if perf requires it).
