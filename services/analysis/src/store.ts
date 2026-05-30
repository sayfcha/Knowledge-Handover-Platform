/**
 * AnalysisStore — opens the recorder's local SQLite file, reads acquisition data into
 * FrameRecords, and writes the analysis tables (window / event_description / activity /
 * sop / step) back into the SAME database. Uses node-sqlite3-wasm (the recorder's engine),
 * so there is no server and no native build. Writes are idempotent (deterministic ids +
 * INSERT OR REPLACE), so re-running analysis on a session overwrites cleanly.
 */
import type { Database } from 'node-sqlite3-wasm'
import { createRequire } from 'node:module'
import { existsSync, rmSync } from 'node:fs'

// node-sqlite3-wasm is CommonJS and assigns its exports dynamically (WASM wrapper), so a
// native ESM `import { Database }` can't be resolved at runtime. Load the constructor via
// createRequire; the class type still comes from the type-only import above.
const require = createRequire(import.meta.url)
const sqlite = require('node-sqlite3-wasm') as {
  Database: new (filename?: string, options?: { fileMustExist?: boolean; readOnly?: boolean }) => Database
}
import type {
  FrameRecord,
  OcrBlock,
  Annotation,
  WindowSegment,
  EventDescription,
  Activity,
  Sop
} from './schemas'
import type { AnalysisResult } from './pipeline'

type Row = Record<string, string | number | bigint | null | Uint8Array>

export interface SessionInfo {
  id: string
  startedAt: number
  endedAt: number | null
  frames: number
}

export class AnalysisStore {
  private readonly db: Database

  constructor(dbPath: string) {
    if (!existsSync(dbPath)) {
      throw new Error(`No recorder database at ${dbPath}`)
    }
    const lockDir = `${dbPath}.lock`
    if (existsSync(lockDir)) {
      try {
        rmSync(lockDir, { recursive: true, force: true })
      } catch {
        /* Database() will surface a clear error if it truly can't open */
      }
    }
    this.db = new sqlite.Database(dbPath)
    this.db.exec('PRAGMA foreign_keys = ON;')
    this.ensureAnalysisTables()
  }

  /** Defensive: create the analysis tables if this DB predates them (additive, idempotent). */
  private ensureAnalysisTables(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS window (
        id TEXT PRIMARY KEY, session_id TEXT NOT NULL, start_ts INTEGER NOT NULL,
        end_ts INTEGER NOT NULL, active_app TEXT, active_window_title TEXT,
        frame_ids TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS event_description (
        id TEXT PRIMARY KEY, window_id TEXT NOT NULL, frame_id TEXT NOT NULL,
        timestamp INTEGER NOT NULL, action TEXT NOT NULL, target_widget TEXT, intent TEXT,
        summary TEXT NOT NULL, data_params TEXT NOT NULL, context_params TEXT NOT NULL,
        evidence TEXT NOT NULL, confidence REAL NOT NULL, model_version TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS activity (
        id TEXT PRIMARY KEY, session_id TEXT NOT NULL, window_id TEXT NOT NULL,
        label TEXT NOT NULL, event_ids TEXT NOT NULL, start_ts INTEGER NOT NULL,
        end_ts INTEGER NOT NULL, context_key TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sop (
        id TEXT PRIMARY KEY, session_id TEXT NOT NULL, activity_id TEXT NOT NULL,
        title TEXT NOT NULL, trigger TEXT NOT NULL, decision_rules TEXT NOT NULL,
        inputs TEXT NOT NULL, outputs TEXT NOT NULL, gotchas TEXT NOT NULL,
        context_params TEXT NOT NULL, data_params TEXT NOT NULL, created_at INTEGER NOT NULL,
        model_version TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS step (
        id TEXT PRIMARY KEY, sop_id TEXT NOT NULL, position INTEGER NOT NULL,
        action TEXT NOT NULL, target_widget TEXT, evidence_ocr_snippet TEXT,
        screenshot_ref TEXT, data_params TEXT, verified_verbatim INTEGER
      );
    `)
  }

  listSessions(): SessionInfo[] {
    const rows = this.db.all(
      `SELECT s.id, s.started_at, s.ended_at,
              (SELECT COUNT(*) FROM frame f WHERE f.session_id = s.id) AS frames
       FROM session s ORDER BY s.started_at DESC`
    ) as Row[]
    return rows.map((r) => ({
      id: String(r.id),
      startedAt: Number(r.started_at),
      endedAt: r.ended_at === null ? null : Number(r.ended_at),
      frames: Number(r.frames)
    }))
  }

  /** Latest session id, or null if the DB has none. */
  latestSessionId(): string | null {
    const row = this.db.get(`SELECT id FROM session ORDER BY started_at DESC LIMIT 1`) as Row | null
    return row ? String(row.id) : null
  }

  /** Read a session's frames with their OCR hint + annotation assembled. */
  readSession(sessionId: string): FrameRecord[] {
    const frames = this.db.all(
      `SELECT id, session_id, timestamp, screenshot_path, active_app, active_window_title, dhash
       FROM frame WHERE session_id = ? ORDER BY timestamp ASC`,
      [sessionId]
    ) as Row[]

    const ocr = this.db.all(
      `SELECT o.frame_id, o.text, o.bbox_x, o.bbox_y, o.bbox_w, o.bbox_h, o.confidence
       FROM ocr_block o JOIN frame f ON o.frame_id = f.id WHERE f.session_id = ?`,
      [sessionId]
    ) as Row[]
    const ocrByFrame = new Map<string, OcrBlock[]>()
    for (const r of ocr) {
      const fid = String(r.frame_id)
      const block: OcrBlock = {
        text: String(r.text),
        bbox: [Number(r.bbox_x), Number(r.bbox_y), Number(r.bbox_w), Number(r.bbox_h)],
        confidence: Number(r.confidence)
      }
      const list = ocrByFrame.get(fid) ?? []
      list.push(block)
      ocrByFrame.set(fid, list)
    }

    const annos = this.db.all(
      `SELECT a.frame_id, a.note, a.tags, a.action_description
       FROM annotation a JOIN frame f ON a.frame_id = f.id WHERE f.session_id = ?`,
      [sessionId]
    ) as Row[]
    const annoByFrame = new Map<string, Annotation>()
    for (const r of annos) {
      annoByFrame.set(String(r.frame_id), {
        note: r.note === null ? undefined : String(r.note),
        tags: r.tags === null ? undefined : safeJsonArray(String(r.tags)),
        actionDescription: r.action_description === null ? undefined : String(r.action_description)
      })
    }

    return frames.map((r) => {
      const id = String(r.id)
      return {
        id,
        sessionId: String(r.session_id),
        timestamp: Number(r.timestamp),
        screenshotPath: String(r.screenshot_path),
        activeApp: r.active_app === null ? undefined : String(r.active_app),
        activeWindowTitle:
          r.active_window_title === null ? undefined : String(r.active_window_title),
        dhash: r.dhash === null || r.dhash === undefined ? undefined : String(r.dhash),
        ocrBlocks: ocrByFrame.get(id) ?? [],
        annotation: annoByFrame.get(id)
      }
    })
  }

  /** Persist a full analysis result; replaces any prior analysis for the same ids. */
  writeAnalysis(result: AnalysisResult): void {
    this.db.exec('BEGIN')
    try {
      for (const w of result.windows) this.writeWindow(w)
      for (const e of result.events) this.writeEvent(e)
      for (const a of result.activities) this.writeActivity(a)
      for (const sop of result.sops) this.writeSop(sop)
      this.db.exec('COMMIT')
    } catch (err) {
      if (this.db.inTransaction) this.db.exec('ROLLBACK')
      throw err
    }
  }

  private writeWindow(w: WindowSegment): void {
    this.db.run(
      `INSERT OR REPLACE INTO window
         (id, session_id, start_ts, end_ts, active_app, active_window_title, frame_ids)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [w.id, w.sessionId, w.startTs, w.endTs, w.activeApp ?? null, w.activeWindowTitle ?? null, JSON.stringify(w.frameIds)]
    )
  }

  private writeEvent(e: EventDescription): void {
    this.db.run(
      `INSERT OR REPLACE INTO event_description
         (id, window_id, frame_id, timestamp, action, target_widget, intent, summary,
          data_params, context_params, evidence, confidence, model_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        e.id, e.windowId, e.frameId, e.timestamp, e.action, e.targetWidget ?? null,
        e.intent ?? null, e.summary, JSON.stringify(e.dataParams), JSON.stringify(e.contextParams),
        JSON.stringify(e.evidence), e.confidence, e.modelVersion
      ]
    )
  }

  private writeActivity(a: Activity): void {
    this.db.run(
      `INSERT OR REPLACE INTO activity
         (id, session_id, window_id, label, event_ids, start_ts, end_ts, context_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [a.id, a.sessionId, a.windowId, a.label, JSON.stringify(a.eventIds), a.startTs, a.endTs, a.contextKey]
    )
  }

  private writeSop(sop: Sop): void {
    this.db.run(
      `INSERT OR REPLACE INTO sop
         (id, session_id, activity_id, title, trigger, decision_rules, inputs, outputs,
          gotchas, context_params, data_params, created_at, model_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sop.id, sop.sessionId, sop.activityId, sop.title, sop.trigger,
        JSON.stringify(sop.decisionRules), JSON.stringify(sop.inputs), JSON.stringify(sop.outputs),
        JSON.stringify(sop.gotchas), JSON.stringify(sop.contextParams), JSON.stringify(sop.dataParams),
        sop.createdAt, sop.modelVersion
      ]
    )
    this.db.run(`DELETE FROM step WHERE sop_id = ?`, [sop.id])
    sop.steps.forEach((s, i) => {
      this.db.run(
        `INSERT OR REPLACE INTO step
           (id, sop_id, position, action, target_widget, evidence_ocr_snippet,
            screenshot_ref, data_params, verified_verbatim)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `${sop.id}:${i}`, sop.id, i, s.action, s.targetWidget ?? null,
          s.evidenceOcrSnippet ?? null, s.screenshotRef ?? null,
          s.dataParams ? JSON.stringify(s.dataParams) : null,
          s.verifiedVerbatim === undefined ? null : s.verifiedVerbatim ? 1 : 0
        ]
      )
    })
  }

  close(): void {
    this.db.close()
  }
}

function safeJsonArray(s: string): string[] | undefined {
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.map(String) : undefined
  } catch {
    return undefined
  }
}
