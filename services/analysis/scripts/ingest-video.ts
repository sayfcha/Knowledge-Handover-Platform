/**
 * Ingest a screen-recording VIDEO into a recorder-shaped SQLite DB, so the existing `analyze`
 * path can consume it without running the Electron capture app. Frames are extracted with
 * ffmpeg (fps sampling + mpdecimate to drop near-duplicate frames). We write NO OCR and leave
 * app/window NULL on purpose — at analyze time the VLM reads each frame and infers both from
 * the pixels (that is the whole point of demoting OCR).
 *
 *   tsx scripts/ingest-video.ts <video> [--out db] [--fps N] [--session id]
 *
 * Then: ./run.sh analyze <db> <session>   (or the printed command).
 */
import type { Database } from 'node-sqlite3-wasm'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const sqlite = require('node-sqlite3-wasm') as { Database: new (filename?: string) => Database }

function flag(name: string, def: string): string {
  const i = process.argv.indexOf(name)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : def
}

const video = process.argv[2]
if (!video || video.startsWith('--') || !existsSync(video)) {
  console.error('usage: tsx scripts/ingest-video.ts <video> [--out db] [--fps N] [--session id]')
  process.exit(1)
}
const dbPath = resolve(flag('--out', '/tmp/relay-video/recorder.db'))
const fps = flag('--fps', '1')
const session = flag('--session', `video-${basename(video).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`)
const framesDir = join(dirname(dbPath), 'frames', session)

if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('ffmpeg not found on PATH — install ffmpeg to ingest a video.')
  process.exit(1)
}

// 1) extract keyframes: sample at <fps>, then mpdecimate drops near-identical consecutive frames.
rmSync(framesDir, { recursive: true, force: true })
mkdirSync(framesDir, { recursive: true })
const ff = spawnSync(
  'ffmpeg',
  ['-i', resolve(video), '-vf', `fps=${fps},mpdecimate`, '-vsync', 'vfr', join(framesDir, 'frame-%05d.png')],
  { stdio: 'inherit' }
)
if (ff.status !== 0) {
  console.error('ffmpeg frame extraction failed.')
  process.exit(1)
}
const pngs = readdirSync(framesDir).filter((f) => f.endsWith('.png')).sort()
if (pngs.length === 0) {
  console.error('No frames extracted — is the video valid?')
  process.exit(1)
}

// 2) write the recorder-shaped DB (same tables AnalysisStore reads). Absolute screenshot_path
//    so the VLM can open each PNG. active_app/active_window_title/dhash stay NULL.
mkdirSync(dirname(dbPath), { recursive: true })
const db = new sqlite.Database(dbPath)
db.exec('PRAGMA foreign_keys = ON;')
db.exec(`
  CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, os TEXT NOT NULL, device_label TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS frame (
    id TEXT PRIMARY KEY, session_id TEXT NOT NULL, timestamp INTEGER NOT NULL,
    screenshot_path TEXT NOT NULL, active_app TEXT, active_window_title TEXT, dhash TEXT
  );
  CREATE TABLE IF NOT EXISTS ocr_block (
    id TEXT PRIMARY KEY, frame_id TEXT NOT NULL, text TEXT NOT NULL,
    bbox_x REAL NOT NULL, bbox_y REAL NOT NULL, bbox_w REAL NOT NULL, bbox_h REAL NOT NULL, confidence REAL NOT NULL
  );
  CREATE TABLE IF NOT EXISTS annotation (
    id TEXT PRIMARY KEY, frame_id TEXT NOT NULL UNIQUE, note TEXT, tags TEXT,
    action_description TEXT, created_at INTEGER NOT NULL
  );
`)

const T0 = 1_700_000_000_000
const stepMs = Math.max(1, Math.round(1000 / Number(fps)))
db.run(`DELETE FROM frame WHERE session_id = ?`, [session])
db.run(`DELETE FROM session WHERE id = ?`, [session])
db.run(`INSERT INTO session (id, started_at, ended_at, os, device_label) VALUES (?, ?, ?, ?, ?)`, [
  session,
  T0,
  T0 + pngs.length * stepMs,
  'video',
  basename(video)
])
pngs.forEach((png, i) => {
  db.run(
    `INSERT INTO frame (id, session_id, timestamp, screenshot_path, active_app, active_window_title, dhash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [`v${String(i + 1).padStart(5, '0')}`, session, T0 + i * stepMs, join(framesDir, png), null, null, null]
  )
})
db.close()

console.log(`\nIngested ${pngs.length} frame(s) from ${basename(video)} → session ${session}`)
console.log(`DB:    ${dbPath}`)
console.log(`Next:  ./run.sh analyze ${dbPath} ${session}\n`)
