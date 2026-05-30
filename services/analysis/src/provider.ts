/**
 * Model providers. The pipeline only ever talks to the `ModelProvider` interface
 * (defined in @relay/schemas), so the real Claude implementation drops in later without
 * touching any pipeline code.
 *
 * `MockModelProvider` is the DEFAULT (M5): deterministic, offline, zero-network. It is good
 * enough to exercise — and measure — the whole pipeline end to end, including the things
 * that actually matter for a financial client:
 *   - neighbour-aware action inference (M1): a verb is a DELTA between frames, never a
 *     single static screenshot;
 *   - it emits verbatim VALUES tagged with their source ('ocr' vs 'model'), which the
 *     pipeline then reconciles against the OCR evidence channel (M3).
 *
 * A real VLM would be far better at perception, but the SAME reconciliation guard catches
 * its hallucinated numbers — that is the whole point of demoting OCR to evidence.
 */
import {
  type ModelProvider,
  type DescribeInput,
  type DescribeOutput,
  type StructureInput,
  type StructureOutput,
  type FrameView,
  type ActionKind,
  type Step,
  type EventDescription,
  contextKeyOf,
  looksLikeVerbatimValue
} from './schemas'

const BUTTON_WORDS = [
  'submit',
  'confirm',
  'save',
  'send',
  'ok',
  'next',
  'continue',
  'approve',
  'execute',
  'search',
  'apply',
  'pay'
]

export class MockModelProvider implements ModelProvider {
  readonly name = 'mock'
  readonly version = 'mock-0.1.0'

  async describeFrame(input: DescribeInput): Promise<DescribeOutput> {
    const { target, neighbors } = input
    const prev = lastBefore(neighbors, target.timestamp)
    const next = firstAfter(neighbors, target.timestamp)

    const contextParams: Record<string, string> = {}
    if (target.activeApp) contextParams.app = target.activeApp
    if (target.activeWindowTitle) contextParams.window = target.activeWindowTitle

    // Verbatim values are lifted from the OCR hint, so they are evidence-backed by default.
    const dataParams: Record<string, string> = {}
    const evidence: DescribeOutput['evidence'] = []
    for (const block of target.ocrHint) {
      if (!looksLikeVerbatimValue(block.text)) continue
      const key = classifyValue(block.text)
      if (key in dataParams) continue
      dataParams[key] = block.text.trim()
      evidence.push({ text: block.text.trim(), frameId: target.frameId, source: 'ocr' })
    }

    const action = inferAction(target, prev, next)

    // Cross-frame inference (M1 + an honest M3 stress test): on a confirm/submit frame the
    // model often "knows" a value from a PRIOR screen that is no longer visible. We emit it
    // tagged source:'model' — reconciliation against THIS frame's OCR will (correctly) fail
    // and flag it unverified, which is exactly the behaviour a bank wants surfaced.
    if ((action === 'submit' || action === 'click') && prev) {
      const carried = prev.ocrHint.find((b) => looksLikeVerbatimValue(b.text))
      if (carried) {
        const key = `confirmed_${classifyValue(carried.text)}`
        if (!(key in dataParams)) {
          dataParams[key] = carried.text.trim()
          evidence.push({ text: carried.text.trim(), frameId: target.frameId, source: 'model' })
        }
      }
    }

    const targetWidget = inferWidget(target, action)
    const intent = inferIntent(action, contextParams)
    const summary = buildSummary(action, targetWidget, contextParams, dataParams)
    const confidence = scoreConfidence(target, prev, next)

    return { action, targetWidget, intent, summary, dataParams, contextParams, evidence, confidence }
  }

  async structureSteps(input: StructureInput): Promise<StructureOutput> {
    const { events, contextKey, activityLabel } = input
    const app = events[0]?.contextParams.app ?? contextKey

    const steps: Step[] = events.map((ev) => ({
      action: ev.summary,
      targetWidget: ev.targetWidget,
      screenshotRef: ev.frameId,
      dataParams: Object.keys(ev.dataParams).length ? ev.dataParams : undefined
      // NOTE: evidenceOcrSnippet + verifiedVerbatim are stamped by the PIPELINE from the
      // reconciled evidence (M3 lives in the pipeline, not the model).
    }))

    const inputs = uniq(events.flatMap((ev) => Object.keys(ev.dataParams)))
    const last = events[events.length - 1]
    const outputs =
      last && (last.action === 'submit' || last.action === 'save')
        ? [`Completed: ${last.summary}`]
        : last
          ? [last.summary]
          : []

    const decisionRules = deriveDecisionRules(events)
    const gotchas = [
      'Values shown come from one observed run — confirm the correct figures for each case.'
      // pipeline appends an "unverified value" gotcha when reconciliation flags any value.
    ]

    return {
      title: activityLabel || `Process in ${app}`,
      trigger: deriveTrigger(events, app),
      steps,
      decisionRules,
      inputs,
      outputs,
      gotchas
    }
  }
}

/* --------------------------- inference helpers --------------------------- */

function lastBefore(views: FrameView[], ts: number): FrameView | undefined {
  return views.filter((v) => v.timestamp < ts).sort((a, b) => b.timestamp - a.timestamp)[0]
}
function firstAfter(views: FrameView[], ts: number): FrameView | undefined {
  return views.filter((v) => v.timestamp > ts).sort((a, b) => a.timestamp - b.timestamp)[0]
}

function valueCount(view: FrameView | undefined): number {
  if (!view) return 0
  return view.ocrHint.filter((b) => looksLikeVerbatimValue(b.text)).length
}

function buttonWordIn(view: FrameView): string | undefined {
  for (const b of view.ocrHint) {
    const t = b.text.trim().toLowerCase()
    const hit = BUTTON_WORDS.find((w) => t === w || t.startsWith(w + ' ') || t.endsWith(' ' + w))
    if (hit) return b.text.trim()
  }
  return undefined
}

/** Neighbour-aware action inference — the verb comes from what CHANGED, not the still frame. */
function inferAction(target: FrameView, prev?: FrameView, next?: FrameView): ActionKind {
  const ctxTarget = contextKeyOf(target.activeApp, target.activeWindowTitle)
  const ctxPrev = prev ? contextKeyOf(prev.activeApp, prev.activeWindowTitle) : ctxTarget
  const ctxNext = next ? contextKeyOf(next.activeApp, next.activeWindowTitle) : ctxTarget

  if (prev && ctxTarget !== ctxPrev) return 'navigate'
  const button = buttonWordIn(target)
  if (button && next && ctxNext !== ctxTarget) return 'submit'
  if (button) return 'click'
  if (valueCount(target) > valueCount(prev)) return 'type'
  if (valueCount(target) > 0) return 'read'
  return 'other'
}

function inferWidget(target: FrameView, action: ActionKind): string | undefined {
  if (action === 'submit' || action === 'click') {
    const button = buttonWordIn(target)
    if (button) return `${button} button`
  }
  if (action === 'navigate') {
    return target.activeWindowTitle ?? target.activeApp
  }
  if (action === 'type') {
    // a short, non-value label (often ending in ':') is the field caption
    const label = target.ocrHint.find(
      (b) => !looksLikeVerbatimValue(b.text) && b.text.trim().length <= 24 && /[:?]?$/.test(b.text)
    )
    return label ? `${label.text.replace(/[:?]\s*$/, '').trim()} field` : 'input field'
  }
  const salient = target.ocrHint[0]?.text.trim()
  return salient && salient.length <= 40 ? salient : undefined
}

function inferIntent(action: ActionKind, ctx: Record<string, string>): string | undefined {
  switch (action) {
    case 'navigate':
      return `move to ${ctx.window ?? ctx.app ?? 'the next screen'}`
    case 'type':
      return 'enter the required data'
    case 'submit':
      return 'commit the entered data'
    case 'click':
      return 'trigger the control'
    case 'read':
      return 'review the displayed information'
    default:
      return undefined
  }
}

function buildSummary(
  action: ActionKind,
  widget: string | undefined,
  ctx: Record<string, string>,
  data: Record<string, string>
): string {
  const where = ctx.window ?? ctx.app ?? 'the application'
  const values = Object.entries(data)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ')
  switch (action) {
    case 'navigate':
      return `Open ${widget ?? where}`
    case 'type':
      return `Enter ${values || 'the value'} into the ${widget ?? 'field'}`
    case 'submit':
      return `Click ${widget ?? 'the action button'} to submit in ${ctx.app ?? where}`
    case 'click':
      return `Click ${widget ?? 'the control'}`
    case 'read':
      return `Review ${where}${values ? ` (${values})` : ''}`
    default:
      return `Activity in ${ctx.app ?? 'the application'}`
  }
}

function scoreConfidence(target: FrameView, prev?: FrameView, next?: FrameView): number {
  const meanOcr = target.ocrHint.length
    ? target.ocrHint.reduce((s, b) => s + b.confidence, 0) / target.ocrHint.length / 100
    : 0.4
  const neighbourSignal = prev || next ? 0.2 : 0
  return Math.min(1, 0.5 * meanOcr + 0.3 + neighbourSignal)
}

function deriveTrigger(events: EventDescription[], app: string): string {
  const first = events[0]
  if (first?.intent) return `When you need to ${first.intent} in ${app}`
  return `When working in ${app}`
}

function deriveDecisionRules(events: EventDescription[]): string[] {
  const rules: string[] = []
  if (events.some((e) => e.action === 'select')) {
    rules.push('Choose the option that matches the case at hand before continuing.')
  }
  if (events.some((e) => e.action === 'submit')) {
    rules.push('Only submit once every required field has been verified.')
  }
  return rules
}

/* ------------------------------ classifiers ------------------------------ */

/** Coarse key for a verbatim value, used both as a dataParam key and for evidence grouping. */
function classifyValue(text: string): string {
  const t = text.trim()
  if (/^[A-Z]{2,4}-?\d{3,}$/i.test(t)) return 'reference'
  if (/^[A-Z]{2}\d{2}[A-Z0-9 ]{10,}$/i.test(t)) return 'iban'
  if (/%/.test(t)) return 'rate'
  if (/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/.test(t)) return 'date'
  if (/[€$£]|[\d.,]{4,}/.test(t)) return 'amount'
  return 'value'
}

function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)]
}
