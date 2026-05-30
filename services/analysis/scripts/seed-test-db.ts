/**
 * Dev utility: write a recorder-shaped SQLite DB with a small synthetic session, so the
 * `analyze` path (AnalysisStore read → pipeline → write-back) can be exercised without
 * running the full Electron capture app.
 *
 *   tsx scripts/seed-test-db.ts [dbPath]   (default: /tmp/relay-test/recorder.db)
 */
import type { Database } from 'node-sqlite3-wasm'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const require = createRequire(import.meta.url)
const sqlite = require('node-sqlite3-wasm') as { Database: new (filename?: string) => Database }

const dbPath = process.argv[2] ?? '/tmp/relay-test/recorder.db'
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

const SESSION = 'seed-session'
const T0 = 1_700_000_000_000
const A = '12297829382473034410'
const B = '6148914691236517205'
const ONES = '18446744073709551615'

db.run(`DELETE FROM ocr_block WHERE frame_id IN (SELECT id FROM frame WHERE session_id = ?)`, [SESSION])
db.run(`DELETE FROM frame WHERE session_id = ?`, [SESSION])
db.run(`DELETE FROM session WHERE id = ?`, [SESSION])
db.run(`INSERT INTO session (id, started_at, ended_at, os, device_label) VALUES (?, ?, ?, ?, ?)`, [
  SESSION,
  T0,
  T0 + 10_000,
  'linux x64',
  'seed'
])

interface Seed {
  id: string
  t: number
  win: string
  dhash: string
  ocr: Array<[string, number]>
}
const frames: Seed[] = [
  { id: 's1', t: 0, win: 'Trade entry', dhash: A, ocr: [['New Order', 95], ['Quantity:', 90]] },
  { id: 's2', t: 2000, win: 'Trade entry', dhash: B, ocr: [['Quantity:', 90], ['500', 93]] },
  { id: 's3', t: 4000, win: 'Trade entry', dhash: ONES, ocr: [['Quantity:', 90], ['500', 93], ['Price:', 90], ['142.75', 91]] },
  { id: 's3dup', t: 5000, win: 'Trade entry', dhash: ONES, ocr: [['Quantity:', 90], ['500', 93]] }, // dedup
  { id: 's4', t: 7000, win: 'Trade entry', dhash: A, ocr: [['Quantity:', 90], ['500', 93], ['Price:', 90], ['142.75', 91], ['Submit', 96]] }
]

for (const f of frames) {
  db.run(
    `INSERT INTO frame (id, session_id, timestamp, screenshot_path, active_app, active_window_title, dhash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [f.id, SESSION, T0 + f.t, `/seed/${f.id}.png`, 'TradingDesk', f.win, f.dhash]
  )
  f.ocr.forEach(([text, conf], i) => {
    db.run(
      `INSERT INTO ocr_block (id, frame_id, text, bbox_x, bbox_y, bbox_w, bbox_h, confidence)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [`${f.id}-o${i}`, f.id, text, 40, 40 + i * 30, 120, 20, conf]
    )
  })
}

db.close()
console.log(`Seeded ${frames.length} frames (session ${SESSION}) into ${dbPath}`)
