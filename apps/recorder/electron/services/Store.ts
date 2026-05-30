import { Database, type Statement } from 'node-sqlite3-wasm'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { OcrBlock, AnnotationInput } from '../../shared/types'

export interface NewSession {
  os: string
  deviceLabel: string
}

export interface FrameRow {
  id: string
  sessionId: string
  timestamp: number
  screenshotPath: string
  activeApp?: string
  activeWindowTitle?: string
  /** 64-bit perceptual dHash as a decimal string; lets Phase-2 analysis dedup
   *  windows without re-decoding the PNG (the recorder already computes it). */
  dhash?: string
}

export interface SessionCounts {
  frames: number
  ocrBlocks: number
}

/**
 * Local, server-less persistence for the acquisition pipeline.
 *
 * Backed by node-sqlite3-wasm (SQLite compiled to WebAssembly, file-backed). Like
 * better-sqlite3 it is fully synchronous, so every call here must run on the main
 * thread only — never the UI thread. Using WASM means zero native compilation, which
 * keeps the app self-contained and immune to Electron/V8 ABI churn.
 */
export class Store {
  private readonly db: Database
  private readonly stmtInsertFrame: Statement
  private readonly stmtInsertOcr: Statement
  private readonly stmtUpsertAnnotation: Statement
  private readonly stmtFrameExists: Statement

  constructor(dbPath: string) {
    mkdirSync(dirname(dbPath), { recursive: true })
    // node-sqlite3-wasm coordinates access with a `<db>.lock` directory. A hard crash can
    // leave a stale one behind, which would make the next open fail with "database is
    // locked". The app is single-instance (see main.ts requestSingleInstanceLock), so any
    // lock dir present at startup is stale and safe to remove.
    const lockDir = `${dbPath}.lock`
    if (existsSync(lockDir)) {
      try {
        rmSync(lockDir, { recursive: true, force: true })
      } catch {
        // best effort — Database() will surface a clear error if it truly can't open
      }
    }
    this.db = new Database(dbPath)
    this.db.exec('PRAGMA foreign_keys = ON;')
    this.migrate()

    this.stmtInsertFrame = this.db.prepare(
      `INSERT INTO frame
         (id, session_id, timestamp, screenshot_path, active_app, active_window_title, dhash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    this.stmtInsertOcr = this.db.prepare(
      `INSERT INTO ocr_block (id, frame_id, text, bbox_x, bbox_y, bbox_w, bbox_h, confidence)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    this.stmtUpsertAnnotation = this.db.prepare(
      `INSERT INTO annotation (id, frame_id, note, tags, action_description, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(frame_id) DO UPDATE SET
         note = excluded.note,
         tags = excluded.tags,
         action_description = excluded.action_description,
         created_at = excluded.created_at`
    )
    this.stmtFrameExists = this.db.prepare(
      `SELECT EXISTS(SELECT 1 FROM frame WHERE id = ?) AS e`
    )
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS session (
        id           TEXT PRIMARY KEY,
        started_at   INTEGER NOT NULL,
        ended_at     INTEGER,
        os           TEXT NOT NULL,
        device_label TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS frame (
        id                  TEXT PRIMARY KEY,
        session_id          TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
        timestamp           INTEGER NOT NULL,
        screenshot_path     TEXT NOT NULL,
        active_app          TEXT,
        active_window_title TEXT,
        dhash               TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_frame_session ON frame(session_id);

      CREATE TABLE IF NOT EXISTS ocr_block (
        id         TEXT PRIMARY KEY,
        frame_id   TEXT NOT NULL REFERENCES frame(id) ON DELETE CASCADE,
        text       TEXT NOT NULL,
        bbox_x     REAL NOT NULL,
        bbox_y     REAL NOT NULL,
        bbox_w     REAL NOT NULL,
        bbox_h     REAL NOT NULL,
        confidence REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ocr_frame ON ocr_block(frame_id);

      CREATE TABLE IF NOT EXISTS annotation (
        id                 TEXT PRIMARY KEY,
        frame_id           TEXT NOT NULL UNIQUE REFERENCES frame(id) ON DELETE CASCADE,
        note               TEXT,
        tags               TEXT,
        action_description TEXT,
        created_at         INTEGER NOT NULL
      );

      /* ---- Phase-2 analysis tables (written by services/analysis; created here so the
         canonical schema is one place and analysis can assume they exist). Purely
         additive — the acquisition tables above are unchanged. ---- */

      CREATE TABLE IF NOT EXISTS window (
        id                  TEXT PRIMARY KEY,
        session_id          TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
        start_ts            INTEGER NOT NULL,
        end_ts              INTEGER NOT NULL,
        active_app          TEXT,
        active_window_title TEXT,
        frame_ids           TEXT NOT NULL   -- JSON array of frame ids
      );
      CREATE INDEX IF NOT EXISTS idx_window_session ON window(session_id);

      CREATE TABLE IF NOT EXISTS event_description (
        id             TEXT PRIMARY KEY,
        window_id      TEXT NOT NULL REFERENCES window(id) ON DELETE CASCADE,
        frame_id       TEXT NOT NULL REFERENCES frame(id) ON DELETE CASCADE,
        timestamp      INTEGER NOT NULL,
        action         TEXT NOT NULL,
        target_widget  TEXT,
        intent         TEXT,
        summary        TEXT NOT NULL,
        data_params    TEXT NOT NULL,       -- JSON
        context_params TEXT NOT NULL,       -- JSON
        evidence       TEXT NOT NULL,       -- JSON array of EvidenceRef
        confidence     REAL NOT NULL,
        model_version  TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_event_window ON event_description(window_id);
      CREATE INDEX IF NOT EXISTS idx_event_frame ON event_description(frame_id);

      CREATE TABLE IF NOT EXISTS activity (
        id          TEXT PRIMARY KEY,
        session_id  TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
        window_id   TEXT NOT NULL REFERENCES window(id) ON DELETE CASCADE,
        label       TEXT NOT NULL,
        event_ids   TEXT NOT NULL,          -- JSON array
        start_ts    INTEGER NOT NULL,
        end_ts      INTEGER NOT NULL,
        context_key TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_activity_session ON activity(session_id);

      CREATE TABLE IF NOT EXISTS sop (
        id             TEXT PRIMARY KEY,
        session_id     TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
        activity_id    TEXT NOT NULL REFERENCES activity(id) ON DELETE CASCADE,
        title          TEXT NOT NULL,
        trigger        TEXT NOT NULL,
        decision_rules TEXT NOT NULL,       -- JSON
        inputs         TEXT NOT NULL,       -- JSON
        outputs        TEXT NOT NULL,       -- JSON
        gotchas        TEXT NOT NULL,       -- JSON
        context_params TEXT NOT NULL,       -- JSON
        data_params    TEXT NOT NULL,       -- JSON
        created_at     INTEGER NOT NULL,
        model_version  TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sop_session ON sop(session_id);

      CREATE TABLE IF NOT EXISTS step (
        id                   TEXT PRIMARY KEY,
        sop_id               TEXT NOT NULL REFERENCES sop(id) ON DELETE CASCADE,
        position             INTEGER NOT NULL,
        action               TEXT NOT NULL,
        target_widget        TEXT,
        evidence_ocr_snippet TEXT,
        screenshot_ref       TEXT,
        data_params          TEXT,          -- JSON
        verified_verbatim    INTEGER        -- 0/1
      );
      CREATE INDEX IF NOT EXISTS idx_step_sop ON step(sop_id);
    `)

    // Upgrade path: a `frame` table created before the dhash column existed needs it added
    // (CREATE TABLE IF NOT EXISTS won't alter an existing table). Idempotent and safe.
    if (!this.columnExists('frame', 'dhash')) {
      this.db.exec('ALTER TABLE frame ADD COLUMN dhash TEXT;')
    }
  }

  /** True if `column` is present on `table` (used to guard additive migrations). */
  private columnExists(table: string, column: string): boolean {
    const rows = this.db.all(`PRAGMA table_info(${table})`) as Array<{ name?: string }>
    return rows.some((r) => r.name === column)
  }

  createSession(input: NewSession): string {
    const id = randomUUID()
    this.db.run(
      `INSERT INTO session (id, started_at, ended_at, os, device_label)
       VALUES (?, ?, NULL, ?, ?)`,
      [id, Date.now(), input.os, input.deviceLabel]
    )
    return id
  }

  endSession(sessionId: string): void {
    this.db.run(`UPDATE session SET ended_at = ? WHERE id = ? AND ended_at IS NULL`, [
      Date.now(),
      sessionId
    ])
  }

  insertFrame(frame: FrameRow): void {
    this.stmtInsertFrame.run([
      frame.id,
      frame.sessionId,
      frame.timestamp,
      frame.screenshotPath,
      frame.activeApp ?? null,
      frame.activeWindowTitle ?? null,
      frame.dhash ?? null
    ])
  }

  /** Bulk-insert OCR blocks for a frame in a single transaction. Returns rows written. */
  insertOcrBlocks(frameId: string, blocks: OcrBlock[]): number {
    if (blocks.length === 0) return 0
    // Only open a transaction if one isn't already active (nesting-safe).
    const owns = !this.db.inTransaction
    if (owns) this.db.exec('BEGIN')
    try {
      for (const b of blocks) {
        this.stmtInsertOcr.run([
          randomUUID(),
          frameId,
          b.text,
          b.bbox[0],
          b.bbox[1],
          b.bbox[2],
          b.bbox[3],
          b.confidence
        ])
      }
      if (owns) this.db.exec('COMMIT')
    } catch (err) {
      if (owns && this.db.inTransaction) {
        try {
          this.db.exec('ROLLBACK')
        } catch {
          // a failed rollback must not mask the original error
        }
      }
      throw err
    }
    return blocks.length
  }

  /** Insert or replace the annotation attached to a frame. */
  upsertAnnotation(input: AnnotationInput): void {
    this.stmtUpsertAnnotation.run([
      randomUUID(),
      input.frameId,
      input.note ?? null,
      input.tags ? JSON.stringify(input.tags) : null,
      input.actionDescription ?? null,
      Date.now()
    ])
  }

  /** True if the given frame id exists (guards annotations against bad frame ids). */
  frameExists(frameId: string): boolean {
    const row = this.stmtFrameExists.get([frameId])
    return Number(row?.e ?? 0) === 1
  }

  countsForSession(sessionId: string): SessionCounts {
    const frames = this.db.get(`SELECT COUNT(*) AS n FROM frame WHERE session_id = ?`, [
      sessionId
    ])
    const ocr = this.db.get(
      `SELECT COUNT(*) AS n FROM ocr_block
       WHERE frame_id IN (SELECT id FROM frame WHERE session_id = ?)`,
      [sessionId]
    )
    return {
      frames: Number(frames?.n ?? 0),
      ocrBlocks: Number(ocr?.n ?? 0)
    }
  }

  close(): void {
    this.stmtInsertFrame.finalize()
    this.stmtInsertOcr.finalize()
    this.stmtUpsertAnnotation.finalize()
    this.stmtFrameExists.finalize()
    this.db.close()
  }
}
