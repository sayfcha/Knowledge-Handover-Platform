// ─────────────────────────────────────────────────────────────────────────────
// Shared data contract for the Relay consumption side (Ask Jacob + Train).
// This is intentionally the *pivot* between capture (Phase 1) and reuse (Phase 2):
// Phase 1 produces Playbooks + Chunks; this app only consumes them.
// ─────────────────────────────────────────────────────────────────────────────

export type Sensitivity = 'C1 Public' | 'C2 Internal' | 'C3 Confidential'

export type SourceKind = 'transcript' | 'regulation' | 'reference-data' | 'capture'

/** A traceable pointer back to where a piece of knowledge came from. */
export interface SourceRef {
  id: string
  label: string // e.g. "Product Coverage transcript"
  locator?: string // e.g. "Walter — instrument coverage call"
  kind: SourceKind
  docId?: string // links to a KnowledgeDoc (where it physically lives)
}

// ── Knowledge sources (where knowledge physically lives) ─────────────────────

export type SystemId = 'outlook' | 'teams' | 'sharepoint' | 'jira' | 'confluence' | 'internal'

export interface KnowledgeSystem {
  id: SystemId
  name: string // "Microsoft Teams"
  short: string // "Teams"
  category: string // "Meetings & chat"
  color: string // hex, used in the graph
  blurb: string
}

export type DocType =
  | 'transcript'
  | 'reference-data'
  | 'regulation'
  | 'email'
  | 'ticket'
  | 'wiki'
  | 'spreadsheet'

/** A concrete document/record in a real system — the "where to find it" target. */
export interface KnowledgeDoc {
  id: string
  title: string
  system: SystemId
  docType: DocType
  sensitivity: Sensitivity
  location: string // human-readable path, e.g. "Teams › FI Compliance › Meetings"
  link: string // deep link / URL (placeholder in the MVP)
  owner: string
  verified: boolean
  lastVerified: string // e.g. "9 days ago"
  summary: string
  topics: string[]
}

/** A retrievable unit of knowledge for the retriever (chunked Phase-1 output). */
export interface Chunk {
  id: string
  text: string
  source: SourceRef
  tags: string[]
  sensitivity: Sensitivity
}

export type StepKind = 'clarify' | 'reasoning' | 'lookup' | 'answer' | 'escalate'

export interface StepOption {
  id: string
  label: string
  next: string // id of the next step
}

/**
 * One node in an expert's decision procedure.
 * The key idea vs. a plain RAG copilot: we don't just *quote* knowledge, the
 * executor *walks* these steps — asking what the expert would ask, then resolving.
 */
export interface PlaybookStep {
  id: string
  kind: StepKind
  /** What the user sees (the question Jacob would ask / the action being taken). */
  prompt: string
  /** The "why" — the tacit reasoning captured from the expert. */
  reasoning?: string
  options?: StepOption[] // for `clarify`
  next?: string // for `reasoning` / `lookup` auto-advance
  sourceIds?: string[] // chunk ids backing this step
  /** Terminal output (for `answer` / `escalate`). */
  outcome?: string
  confidence?: 'high' | 'medium' | 'low'
}

export interface Playbook {
  id: string
  title: string
  expert: string
  role: string
  topic: string
  summary: string
  triggers: string[] // keywords used by the retriever
  sensitivity: Sensitivity
  startStep: string
  steps: Record<string, PlaybookStep>
  capturedFrom: SourceRef
}

// ── Training (gamified) ──────────────────────────────────────────────────────

export interface ChallengeOption {
  id: string
  label: string
  correct: boolean
  explanation: string
}

/** Persona dialogue that wraps a challenge as a realistic conversation. */
export interface PersonaTurn {
  ask: string // how the persona poses this moment
  reactCorrect: string // persona's reaction to the right call
  reactWrong: string // persona's pushback on a wrong call
}

export interface Challenge {
  id: string
  situation: string
  question: string
  options: ChallengeOption[]
  sourceIds?: string[]
  cosmina?: PersonaTurn
}

export interface Scenario {
  id: string
  title: string
  topic: string
  playbookId: string
  difficulty: 'Starter' | 'Core' | 'Edge case'
  xp: number
  blurb: string
  intro?: string // persona's opening line
  outro?: string // persona's closing line
  challenges: Challenge[]
}

export interface Badge {
  id: string
  label: string
  description: string
  emoji: string
}
