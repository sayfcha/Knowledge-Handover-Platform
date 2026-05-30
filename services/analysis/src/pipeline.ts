/**
 * The two-stage analysis pipeline:
 *
 *   frames ──select──▶ keyframes ──window──▶ segments
 *          ──describe (VLM, neighbour-aware, M1)──▶ events
 *          ──cluster (≥3)──▶ activities
 *          ──structure (LLM)──▶ SOPs
 *
 * The model is reached ONLY through the ModelProvider seam, so this code is identical
 * whether the provider is the offline mock or real Claude. Windows are perceived in
 * parallel and activities are structured in parallel (batch/async, never real-time).
 *
 * The verbatim-evidence guard (M3) lives HERE, not in the model: every value a model emits
 * is reconciled against the frame's OCR. "Verified" means the value is provably on-screen —
 * provenance, not correctness; OCR quality still bounds correctness (why native OCR / higher
 * frame resolution matter, M6). Values with no on-screen evidence are flagged, not dropped.
 */
import {
  type ModelProvider,
  type FrameRecord,
  type FrameView,
  type WindowSegment,
  type EventDescription,
  type Activity,
  type Sop,
  type Step,
  type EvidenceRef,
  type DescribeOutput,
  type PipelineConfig,
  DEFAULT_PIPELINE_CONFIG,
  contextKeyOf
} from './schemas'
import { selectKeyframes, type SelectionReport } from './select'
import { buildWindows } from './window'
import { clusterWindow } from './cluster'
import { ocrMatches, valueVerified } from './util'

export interface AnalysisResult {
  sessionId: string
  providerName: string
  providerVersion: string
  selection: SelectionReport
  windows: WindowSegment[]
  events: EventDescription[]
  activities: Activity[]
  sops: Sop[]
}

export async function analyzeSession(
  sessionId: string,
  frames: FrameRecord[],
  provider: ModelProvider,
  cfg: PipelineConfig = DEFAULT_PIPELINE_CONFIG,
  now: number = Date.now()
): Promise<AnalysisResult> {
  const selection = selectKeyframes(frames, cfg)
  const windows = buildWindows(sessionId, selection.kept, cfg)

  // ---- Stage 1: perceive every keyframe. Neighbours are GLOBAL temporal neighbours (M1),
  // NOT limited to the window — otherwise a frame on a window boundary loses the very delta
  // that defines its action (e.g. a Submit that opens the next screen). Frames are perceived
  // in parallel (batch/async, never real-time).
  const kept = selection.kept
  const views = kept.map(toView)
  const windowOf = new Map<string, string>()
  for (const w of windows) for (const fid of w.frameIds) windowOf.set(fid, w.id)

  const events = await Promise.all(
    kept.map(async (frame, i) => {
      const neighbors: FrameView[] = []
      if (i > 0) neighbors.push(views[i - 1]!)
      if (i < views.length - 1) neighbors.push(views[i + 1]!)
      const raw = await provider.describeFrame({ target: views[i]!, neighbors })
      const ev: EventDescription = {
        id: `ev_${frame.id}`,
        windowId: windowOf.get(frame.id) ?? windows[0]?.id ?? `w_${sessionId}_0`,
        frameId: frame.id,
        timestamp: frame.timestamp,
        action: raw.action,
        targetWidget: raw.targetWidget,
        intent: raw.intent,
        summary: raw.summary,
        dataParams: raw.dataParams,
        contextParams: raw.contextParams,
        evidence: reconcile(frame, raw),
        confidence: raw.confidence,
        modelVersion: provider.version
      }
      return ev
    })
  )
  const eventsByWindow = new Map<string, EventDescription[]>(windows.map((w) => [w.id, []]))
  for (const ev of events) eventsByWindow.get(ev.windowId)?.push(ev)

  // ---- Stage 2: cluster into activities, then structure each into an SOP (in parallel) ----
  const activities: Activity[] = []
  const eventsByActivity = new Map<string, EventDescription[]>()
  for (const w of windows) {
    const wEvents = eventsByWindow.get(w.id)!
    const { activities: acts } = clusterWindow(w, wEvents, cfg)
    const byId = new Map(wEvents.map((e) => [e.id, e]))
    for (const act of acts) {
      activities.push(act)
      eventsByActivity.set(
        act.id,
        act.eventIds.map((id) => byId.get(id)!).filter(Boolean)
      )
    }
  }

  const sops = await Promise.all(
    activities.map((act) =>
      structureActivity(act, eventsByActivity.get(act.id) ?? [], provider, now)
    )
  )

  return {
    sessionId,
    providerName: provider.name,
    providerVersion: provider.version,
    selection: selection.report,
    windows,
    events,
    activities,
    sops
  }
}

/* ------------------------------- stage 1 -------------------------------- */

/** M3: reconcile each model-emitted value against the frame's OCR (the evidence channel). */
function reconcile(frame: FrameRecord, raw: DescribeOutput): EvidenceRef[] {
  const refs: EvidenceRef[] = []
  for (const value of Object.values(raw.dataParams)) {
    const block = frame.ocrBlocks.find((b) => ocrMatches(b.text, value))
    if (block) {
      refs.push({
        frameId: frame.id,
        text: block.text,
        bbox: block.bbox,
        source: 'ocr',
        verified: true
      })
    } else {
      refs.push({ frameId: frame.id, text: value, source: 'model', verified: false })
    }
  }
  return refs
}

/* ------------------------------- stage 2 -------------------------------- */

async function structureActivity(
  activity: Activity,
  events: EventDescription[],
  provider: ModelProvider,
  now: number
): Promise<Sop> {
  const out = await provider.structureSteps({
    activityLabel: activity.label,
    events,
    contextKey: activity.contextKey
  })

  const eventByFrame = new Map(events.map((e) => [e.frameId, e]))
  let unverified = 0

  // Re-stamp each step's evidence + verification from the reconciled events (M3 enforced in
  // the pipeline, regardless of what the model claimed).
  const steps: Step[] = out.steps.map((s) => {
    const ev = s.screenshotRef ? eventByFrame.get(s.screenshotRef) : undefined
    const dpValues = Object.values(s.dataParams ?? {})
    const verifiedVerbatim =
      dpValues.length === 0
        ? undefined
        : dpValues.every((v) => (ev ? valueVerified(ev, v) : false))
    if (verifiedVerbatim === false) unverified += dpValues.filter((v) => !(ev && valueVerified(ev, v))).length
    return {
      ...s,
      evidenceOcrSnippet: ev?.evidence.find((e) => e.verified)?.text,
      verifiedVerbatim
    }
  })

  const gotchas = [...out.gotchas]
  if (unverified > 0) {
    gotchas.push(
      `${unverified} value(s) could not be verified against on-screen text — confirm them manually before relying on this SOP.`
    )
  }

  const first = events[0]
  return {
    id: `sop_${activity.id}`,
    sessionId: activity.sessionId,
    activityId: activity.id,
    title: out.title,
    trigger: out.trigger,
    steps,
    decisionRules: out.decisionRules,
    inputs: out.inputs,
    outputs: out.outputs,
    gotchas,
    contextParams: first?.contextParams ?? {},
    dataParams: mergeVerifiedValues(events),
    createdAt: now,
    modelVersion: provider.version
  }
}

/* ------------------------------- helpers -------------------------------- */

function toView(f: FrameRecord): FrameView {
  return {
    frameId: f.id,
    timestamp: f.timestamp,
    imagePath: f.screenshotPath,
    ocrHint: f.ocrBlocks,
    activeApp: f.activeApp,
    activeWindowTitle: f.activeWindowTitle
  }
}

/**
 * Representative example values for the SOP. We KEEP every captured value (verified or not):
 * with a strong VLM perceiver the model's own reading is a trustworthy verbatim channel, and
 * our OCR is poor — so OCR non-verification must NOT blank the example values (that would gut
 * the handbook). OCR-verified values still win on key collisions; unverified ones are surfaced
 * but flagged per-step via `verifiedVerbatim` (M3 = flag, don't drop).
 */
function mergeVerifiedValues(events: EventDescription[]): Record<string, string> {
  const all: Record<string, string> = {}
  const verified: Record<string, string> = {}
  for (const ev of events) {
    for (const [k, v] of Object.entries(ev.dataParams)) {
      if (!(k in all)) all[k] = v
      if (!(k in verified) && valueVerified(ev, v)) verified[k] = v
    }
  }
  return { ...all, ...verified }
}

