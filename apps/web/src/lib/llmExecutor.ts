import type { Playbook, PlaybookStep } from '../types'
import { chunkById } from '../data/chunks'
import { docById, systemById } from '../data/sources'
import type { TraceEntry } from './executor'

// ─────────────────────────────────────────────────────────────────────────────
// Client for the Relay LLM executor (apps/api). The deterministic graph stays in
// control; these calls just make it fluent:
//   • routeChoice — free-text answer → one of the step's branch ids
//   • draftReply  — captured trace + sources → a grounded, cited client reply
// Calls go to /api/* which Vite proxies to the API server (key stays server-side).
// ─────────────────────────────────────────────────────────────────────────────

const BASE = import.meta.env.VITE_API_BASE ?? ''

export interface RouteResult {
  optionId: string
  rephrase: string
}

export interface DraftResult {
  reply: string
  whereToVerify: string[]
  citedChunkIds: string[]
  confidence: 'high' | 'medium' | 'low'
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error((data as any).error || `Request failed (${res.status})`)
  }
  return res.json() as Promise<T>
}

/** Has the API been reached at least once this session? (best-effort) */
export async function apiHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/health`)
    if (!res.ok) return false
    const data = await res.json()
    return !!data.keyConfigured
  } catch {
    return false
  }
}

/** Map a user's free-text answer to one of the current clarify step's branches. */
export function routeChoice(
  question: string,
  step: PlaybookStep,
  userInput: string,
): Promise<RouteResult> {
  return post<RouteResult>('/api/executor/route', {
    question,
    stepPrompt: step.prompt,
    stepReasoning: step.reasoning,
    options: (step.options ?? []).map((o) => ({ id: o.id, label: o.label })),
    userInput,
  })
}

/** Draft a grounded client reply from the captured trace + the cited sources. */
export function draftReply(
  question: string,
  playbook: Playbook,
  trace: TraceEntry[],
): Promise<DraftResult> {
  const terminal = trace[trace.length - 1]?.step
  // collect the source chunks referenced anywhere in the trace
  const ids = new Set<string>()
  for (const t of trace) t.step.sourceIds?.forEach((id) => ids.add(id))
  const chunks = [...ids]
    .map((id) => {
      const ch = chunkById(id)
      if (!ch) return null
      const doc = ch.source.docId ? docById(ch.source.docId) : undefined
      const where = doc ? `${systemById(doc.system).name} — ${doc.location}` : ch.source.label
      return { id: ch.id, text: ch.text, source: ch.source.label, where }
    })
    .filter(Boolean) as { id: string; text: string; source: string; where: string }[]

  return post<DraftResult>('/api/executor/draft', {
    question,
    expert: playbook.expert,
    steps: trace.map((t) => ({
      kind: t.step.kind,
      prompt: t.step.prompt,
      reasoning: t.step.reasoning,
      chosenLabel: t.chosenLabel,
    })),
    outcome: terminal?.outcome,
    chunks,
  })
}
