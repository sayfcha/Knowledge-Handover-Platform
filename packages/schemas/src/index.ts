/**
 * @relay/schemas — the shared data contract for the whole Relay pipeline:
 *   acquisition (apps/recorder)  →  analysis (services/analysis)  →  catalog (SOPs).
 *
 * Design notes (validated architecture):
 *  - The PIXEL is the source of truth; OCR is a LOW-TRUST hint + verbatim-evidence channel.
 *  - Perception is NEIGHBOR-AWARE: an action is a delta between frames, not a single frame (M1).
 *  - Verbatim values (amounts, IBANs, ids) must be EVIDENCE-BACKED or flagged unverified (M3).
 *  - Everything here is plain data so analysis stays decoupled from the Electron app.
 */

/* ============================================================ */
/* Acquisition layer — mirrors the recorder's SQLite rows.       */
/* ============================================================ */

/** A single block of OCR-extracted text with its position on the captured frame. */
export interface OcrBlock {
  text: string
  /** [x, y, width, height] in captured-frame pixels. */
  bbox: [number, number, number, number]
  /** 0–100 confidence reported by the OCR engine. */
  confidence: number
}

/** Manual context the user attached to a frame during capture. */
export interface Annotation {
  note?: string
  tags?: string[]
  actionDescription?: string
}

/**
 * A retained frame as analysis consumes it. The `dhash` is the perceptual hash the
 * recorder already computed as a capture-time selector; persisting it lets analysis
 * dedup windows without re-decoding PNGs (M4). `ocrBlocks` is a HINT, never truth.
 */
export interface FrameRecord {
  id: string
  sessionId: string
  /** epoch ms */
  timestamp: number
  /** absolute path of the full-res frame PNG on disk — the real VLM input. */
  screenshotPath: string
  activeApp?: string
  activeWindowTitle?: string
  /** 64-bit dHash as a decimal string (SQLite has no unsigned 64-bit integer). */
  dhash?: string
  /** Low-trust OCR hint / verbatim-evidence source. May be empty if OCR was deferred. */
  ocrBlocks: OcrBlock[]
  annotation?: Annotation
}

/* ============================================================ */
/* Analysis layer — windows, events, activities.                */
/* ============================================================ */

/** Coarse verb taxonomy for a recognised on-screen action. */
export type ActionKind =
  | 'click'
  | 'type'
  | 'select'
  | 'navigate'
  | 'open'
  | 'close'
  | 'submit'
  | 'save'
  | 'copy'
  | 'read'
  | 'wait'
  | 'other'

/**
 * A temporal segment of a session (~100 s / ≤32 keyframes) sharing one app context.
 * Frames are grouped into windows before perception so VLM context stays coherent (M4).
 */
export interface WindowSegment {
  id: string
  sessionId: string
  startTs: number
  endTs: number
  /** keyframe ids selected into this window, in chronological order. */
  frameIds: string[]
  /** dominant app/window for the segment (the "context params"). */
  activeApp?: string
  activeWindowTitle?: string
}

/** A snippet of evidence backing a verbatim value emitted by perception. */
export interface EvidenceRef {
  frameId: string
  text: string
  bbox?: [number, number, number, number]
  /** 'ocr' = lifted from the OCR hint (trusted verbatim); 'model' = stated by the VLM. */
  source: 'ocr' | 'model'
  /** True once the value has been reconciled against an OCR block (M3). */
  verified: boolean
}

/**
 * Per-keyframe perception output: WHAT happened on this frame, inferred with neighbor
 * context. Separates DATA params (variable values that change run-to-run) from CONTEXT
 * params (app / window — the normalisation key for repeated runs of the same task).
 */
export interface EventDescription {
  id: string
  windowId: string
  frameId: string
  timestamp: number
  action: ActionKind
  /** the UI element acted on, e.g. "Submit button", "IBAN field". */
  targetWidget?: string
  /** why the user did it, if inferable. */
  intent?: string
  /** natural-language description of the action. */
  summary: string
  /** variable VALUES (e.g. { amount: "1,200.00", iban: "CH93…" }) — evidence-backed. */
  dataParams: Record<string, string>
  /** stable CONTEXT (e.g. { app: "Avaloq", window: "Payment entry" }). */
  contextParams: Record<string, string>
  /** OCR snippets backing the verbatim values in dataParams. */
  evidence: EvidenceRef[]
  /** 0..1 model confidence in this description. */
  confidence: number
  modelVersion: string
}

/**
 * A cluster of ≥3 consecutive events that form one coherent sub-task within a window.
 * Activities are the unit a single SOP is written from.
 */
export interface Activity {
  id: string
  sessionId: string
  windowId: string
  label: string
  /** member event ids in chronological order (length ≥ 3 by construction). */
  eventIds: string[]
  startTs: number
  endTs: number
  /** normalised app|window key used to merge repeated runs of the same task. */
  contextKey: string
}

/* ============================================================ */
/* Catalog layer — the teachable SOP.                            */
/* ============================================================ */

/** One instruction in an SOP, traceable back to the frame that evidences it. */
export interface Step {
  action: string
  targetWidget?: string
  /** verbatim text lifted from OCR that proves this step happened. */
  evidenceOcrSnippet?: string
  /** frame id (or path) a trainer can show to illustrate the step. */
  screenshotRef?: string
  /** variable values used at this step. */
  dataParams?: Record<string, string>
  /** true if every value in dataParams was reconciled against OCR (M3). */
  verifiedVerbatim?: boolean
}

/**
 * A Standard Operating Procedure — the structured, teachable process the trainer-agent
 * will eventually teach. Written by the LLM structuring stage from one Activity.
 */
export interface Sop {
  id: string
  sessionId: string
  activityId: string
  title: string
  /** the trigger / "when do I do this". */
  trigger: string
  steps: Step[]
  /** branch logic: "if X then Y". */
  decisionRules: string[]
  inputs: string[]
  outputs: string[]
  /** pitfalls / edge cases worth warning a new hire about. */
  gotchas: string[]
  /** stable context this SOP was observed in (normalisation key). */
  contextParams: Record<string, string>
  /** representative variable values from the observed run (an example, not a rule). */
  dataParams: Record<string, string>
  createdAt: number
  modelVersion: string
}

/* ============================================================ */
/* ModelProvider — the seam between the pipeline and the model. */
/* The pipeline only ever talks to this interface; a Mock impl   */
/* is the default (M5), and Claude drops in behind it later.     */
/* ============================================================ */

/** What the provider is shown for ONE keyframe. The image path is the truth; OCR is a hint. */
export interface FrameView {
  frameId: string
  timestamp: number
  /** absolute path to the full-res PNG — the pixel source of truth. */
  imagePath: string
  /** optional inline bytes (base64) for a real VLM that takes image content directly. */
  imageBase64?: string
  /** LOW-TRUST OCR hint. Never treated as ground truth. */
  ocrHint: OcrBlock[]
  activeApp?: string
  activeWindowTitle?: string
}

/**
 * Perception input. NEIGHBOR-AWARE by design (M1): the model sees the frames immediately
 * before/after the target so it can infer the ACTION (a delta) rather than guessing a verb
 * from a single static screenshot.
 */
export interface DescribeInput {
  target: FrameView
  /** chronologically-ordered neighbours (typically prev + next). */
  neighbors: FrameView[]
}

/** Raw perception output before the pipeline reconciles evidence and assigns ids. */
export interface DescribeOutput {
  action: ActionKind
  targetWidget?: string
  intent?: string
  summary: string
  dataParams: Record<string, string>
  contextParams: Record<string, string>
  /** values the model believes it saw; the pipeline verifies these against OCR (M3). */
  evidence: Array<{ text: string; frameId: string; source: 'ocr' | 'model' }>
  confidence: number
}

/** Structuring input: a labelled activity's events plus its normalisation key. */
export interface StructureInput {
  activityLabel: string
  events: EventDescription[]
  contextKey: string
}

/** Structuring output: the SOP body (ids/timestamps are stamped by the pipeline). */
export interface StructureOutput {
  title: string
  trigger: string
  steps: Step[]
  decisionRules: string[]
  inputs: string[]
  outputs: string[]
  gotchas: string[]
}

/**
 * The two-stage contract. `describeFrame` PERCEIVES (vision); `structureSteps` STRUCTURES
 * (text). Both are Claude in production; both are mocked for offline dev/demo (M5).
 */
export interface ModelProvider {
  readonly name: string
  readonly version: string
  /** Stage 1 — VLM reads pixels (+ neighbours, + OCR hint) → semantic event. */
  describeFrame(input: DescribeInput): Promise<DescribeOutput>
  /** Stage 2 — LLM groups events → a structured SOP. */
  structureSteps(input: StructureInput): Promise<StructureOutput>
}

/* ============================================================ */
/* Tuning knobs (one place so the pipeline + harness agree).     */
/* ============================================================ */

export interface PipelineConfig {
  /** Hamming distance at/under which two keyframes are treated as duplicates (M4 dedup). */
  dedupHammingThreshold: number
  /** Max wall-clock span of one window in ms (VLM context coherence). */
  windowMaxSpanMs: number
  /** Soft target frames per window. */
  windowTargetFrames: number
  /** Hard cap on frames per window. */
  windowMaxFrames: number
  /** Hard cap on keyframes analysed per session — never silently exceeded (M4). */
  maxKeyframesPerSession: number
  /** Minimum events for a cluster to become an Activity (≥3 per the spec). */
  minEventsPerActivity: number
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  dedupHammingThreshold: 12,
  windowMaxSpanMs: 100_000,
  windowTargetFrames: 20,
  windowMaxFrames: 32,
  maxKeyframesPerSession: 400,
  minEventsPerActivity: 3
}

/* ============================================================ */
/* Small shared helpers (kept here so all consumers agree).      */
/* ============================================================ */

/** Hamming distance between two 64-bit dHashes given as decimal strings. */
export function hammingDistance(a: string, b: string): number {
  let x = BigInt(a) ^ BigInt(b)
  let count = 0
  while (x > 0n) {
    count += Number(x & 1n)
    x >>= 1n
  }
  return count
}

/** Normalised context key used to merge repeated runs of the same task. */
export function contextKeyOf(activeApp?: string, activeWindowTitle?: string): string {
  const app = (activeApp ?? 'unknown').trim().toLowerCase()
  const win = (activeWindowTitle ?? '').trim().toLowerCase()
  return win ? `${app} | ${win}` : app
}

/**
 * Heuristic test for "this string is a value a financial process cares about getting
 * verbatim" — amounts, account numbers, IBANs, dates, percentages, reference codes.
 * Used by both the verbatim-grounding rule (M3) and the harness fidelity metric.
 */
export function looksLikeVerbatimValue(text: string): boolean {
  const t = text.trim()
  if (t.length === 0) return false
  return (
    /\d/.test(t) &&
    (/^[A-Z]{2}\d{2}[A-Z0-9 ]{10,}$/i.test(t) || // IBAN-ish
      /[\d.,]{2,}/.test(t) || // amounts / numbers
      /%/.test(t) || // percentages
      /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/.test(t)) // dates
  )
}
