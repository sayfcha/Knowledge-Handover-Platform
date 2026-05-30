/**
 * KnowledgeStore — the catalogued job-process knowledge base, in its OWN SQLite file
 * (relay-analysis.db), separate from the recorder DB (which another process owns + locks).
 * One row per job process, keyed by slug, INSERT OR REPLACE so re-running a session updates
 * in place instead of duplicating. The teacher agent reads from here.
 */
import type { Database } from 'node-sqlite3-wasm'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { type Handbook } from './handbook'

const require = createRequire(import.meta.url)
const sqlite = require('node-sqlite3-wasm') as {
  Database: new (filename?: string, options?: { fileMustExist?: boolean; readOnly?: boolean }) => Database
}

type Row = Record<string, string | number | bigint | null | Uint8Array>

export interface JobProcess {
  slug: string
  sessionId: string
  category: string
  title: string
  trigger: string
  handbookMd: string
  createdAt: number
}

export class KnowledgeStore {
  private readonly db: Database

  constructor(dbPath: string) {
    mkdirSync(dirname(dbPath), { recursive: true })
    const lockDir = `${dbPath}.lock`
    if (existsSync(lockDir)) {
      try {
        rmSync(lockDir, { recursive: true, force: true })
      } catch {
        /* Database() will surface a clear error if it truly can't open */
      }
    }
    this.db = new sqlite.Database(dbPath)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS job_process (
        slug TEXT PRIMARY KEY, session_id TEXT NOT NULL, category TEXT NOT NULL,
        title TEXT NOT NULL, trigger TEXT NOT NULL, steps_json TEXT NOT NULL,
        values_json TEXT NOT NULL, handbook_md TEXT NOT NULL, created_at INTEGER NOT NULL
      );
    `)
  }

  upsert(h: Handbook, sessionId: string, now: number): void {
    this.db.run(
      `INSERT OR REPLACE INTO job_process
         (slug, session_id, category, title, trigger, steps_json, values_json, handbook_md, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [h.slug, sessionId, h.category, h.title, h.trigger, JSON.stringify(h.steps), JSON.stringify(h.values), h.markdown, now]
    )
  }

  list(): JobProcess[] {
    const rows = this.db.all(`SELECT * FROM job_process ORDER BY created_at DESC`) as Row[]
    return rows.map(toJobProcess)
  }

  /** Find one job process by fuzzy text (LIKE on title/category/body), or the latest if no query. */
  find(query?: string): JobProcess | null {
    if (!query) {
      const row = this.db.get(`SELECT * FROM job_process ORDER BY created_at DESC LIMIT 1`) as Row | null
      return row ? toJobProcess(row) : null
    }
    const like = `%${query.toLowerCase()}%`
    const row = this.db.get(
      `SELECT * FROM job_process
       WHERE lower(title) LIKE ? OR lower(category) LIKE ? OR lower(handbook_md) LIKE ?
       ORDER BY created_at DESC LIMIT 1`,
      [like, like, like]
    ) as Row | null
    return row ? toJobProcess(row) : null
  }

  close(): void {
    this.db.close()
  }
}

function toJobProcess(r: Row): JobProcess {
  return {
    slug: String(r.slug),
    sessionId: String(r.session_id),
    category: String(r.category),
    title: String(r.title),
    trigger: String(r.trigger),
    handbookMd: String(r.handbook_md),
    createdAt: Number(r.created_at)
  }
}
