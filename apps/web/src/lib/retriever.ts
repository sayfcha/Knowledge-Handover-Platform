import type { Chunk, Playbook, Sensitivity } from '../types'
import { CHUNKS } from '../data/chunks'
import { PLAYBOOKS } from '../data/playbooks'

// ─────────────────────────────────────────────────────────────────────────────
// Minimal keyword retriever — stands in for vector search in the MVP. It selects
// the best-matching *playbook* (not just similar text) plus supporting chunks,
// and respects a sensitivity ceiling (governance).
// ─────────────────────────────────────────────────────────────────────────────

const SENS_RANK: Record<Sensitivity, number> = {
  'C1 Public': 1,
  'C2 Internal': 2,
  'C3 Confidential': 3,
}

const tokenize = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2)

function score(query: string, haystack: string): number {
  const terms = tokenize(query)
  const hay = haystack.toLowerCase()
  let s = 0
  for (const t of terms) if (hay.includes(t)) s += 1
  return s
}

export interface RetrievalResult {
  playbook: Playbook | null
  chunks: Chunk[]
  confidence: number // 0..1 — how strong the top match was
}

export function retrieve(query: string, maxSensitivity: Sensitivity = 'C3 Confidential'): RetrievalResult {
  const ceiling = SENS_RANK[maxSensitivity]

  const ranked = PLAYBOOKS.filter((p) => SENS_RANK[p.sensitivity] <= ceiling)
    .map((p) => ({
      p,
      s: score(query, `${p.title} ${p.topic} ${p.summary} ${p.triggers.join(' ')}`),
    }))
    .sort((a, b) => b.s - a.s)

  const top = ranked[0]
  const playbook = top && top.s > 0 ? top.p : null

  const chunks = CHUNKS.filter((c) => SENS_RANK[c.sensitivity] <= ceiling)
    .map((c) => ({ c, s: score(query, `${c.text} ${c.tags.join(' ')}`) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((x) => x.c)

  // Crude confidence: ratio of top score to query length, capped.
  const qLen = Math.max(tokenize(query).length, 1)
  const confidence = top ? Math.min(1, top.s / qLen) : 0

  return { playbook, chunks, confidence }
}
