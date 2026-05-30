/**
 * ClaudeCliProvider — the REAL perception/structuring provider. It shells out to the
 * `claude` CLI in headless mode (`claude -p`), which reads the frame PNGs from disk via the
 * Read tool. This consumes the local Claude *subscription* — no API key, no billed tokens.
 *
 * It implements the same ModelProvider seam as the mock, so the pipeline is untouched. Every
 * call is defensive: on a missing binary, timeout, bad JSON, or missing image it logs a
 * warning and falls back to the mock for that frame, so a demo never crashes.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import {
  type ModelProvider,
  type DescribeInput,
  type DescribeOutput,
  type StructureInput,
  type StructureOutput,
  type FrameView,
  type ActionKind,
  type Step
} from './schemas'
import { MockModelProvider } from './provider'

const ACTION_KINDS: ReadonlySet<string> = new Set<ActionKind>([
  'click', 'type', 'select', 'navigate', 'open', 'close', 'submit', 'save', 'copy', 'read', 'wait', 'other'
])

/** Cap concurrent `claude` processes — CLI calls are slow; don't fork 200 at once. */
class Semaphore {
  private active = 0
  private readonly queue: Array<() => void> = []
  constructor(private readonly max: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max) await new Promise<void>((r) => this.queue.push(r))
    this.active += 1
    try {
      return await fn()
    } finally {
      this.active -= 1
      this.queue.shift()?.()
    }
  }
}

export class ClaudeCliProvider implements ModelProvider {
  readonly name = 'claude-cli'
  readonly version = `claude-cli-0.1.0${process.env.RELAY_CLAUDE_MODEL ? `(${process.env.RELAY_CLAUDE_MODEL})` : ''}`

  private readonly mock = new MockModelProvider()
  private readonly gate = new Semaphore(Number(process.env.RELAY_CLAUDE_CONCURRENCY ?? 3))
  private readonly timeoutMs = Number(process.env.RELAY_CLAUDE_TIMEOUT_MS ?? 120_000)

  async describeFrame(input: DescribeInput): Promise<DescribeOutput> {
    const { target } = input
    if (!existsSync(target.imagePath)) {
      warn(`frame ${target.frameId}: image not found at ${target.imagePath} — mock fallback`)
      return this.mock.describeFrame(input)
    }
    try {
      const raw = await this.gate.run(() => callClaude(describePrompt(input), { allowRead: true }, this.timeoutMs))
      return coerceDescribe(parseModelJson(raw), target.frameId)
    } catch (err) {
      warn(`frame ${target.frameId}: ${msg(err)} — mock fallback`)
      return this.mock.describeFrame(input)
    }
  }

  async structureSteps(input: StructureInput): Promise<StructureOutput> {
    const frameIds = new Set(input.events.map((e) => e.frameId))
    try {
      const raw = await this.gate.run(() => callClaude(structurePrompt(input), { allowRead: false }, this.timeoutMs))
      return coerceStructure(parseModelJson(raw), input, frameIds)
    } catch (err) {
      warn(`activity "${input.activityLabel}": ${msg(err)} — mock fallback`)
      return this.mock.structureSteps(input)
    }
  }
}

/* ------------------------------- prompts -------------------------------- */

function describePrompt(input: DescribeInput): string {
  const { target, neighbors } = input
  const before = neighbors.filter((n) => n.timestamp < target.timestamp)
  const after = neighbors.filter((n) => n.timestamp > target.timestamp)
  const neigh = (label: string, vs: FrameView[]): string =>
    vs.map((v) => `  - ${label}: app=${v.activeApp ?? '?'} window=${v.activeWindowTitle ?? '?'} ts=${v.timestamp}`).join('\n')
  const ocr = target.ocrHint.map((b) => b.text).filter(Boolean).slice(0, 40).join(' | ')

  return [
    'You are a perception module reading ONE screenshot from a recording of an employee doing a work task.',
    'Infer the SINGLE on-screen action this frame represents. Use the neighbour frames as before/after context:',
    'the action is the DELTA between frames (e.g. "type", "submit", "navigate"), not a static description.',
    '',
    `Open and read this screenshot with the Read tool: ${target.imagePath}`,
    '',
    `This frame — app: ${target.activeApp ?? '?'} | window: ${target.activeWindowTitle ?? '?'} | ts: ${target.timestamp}`,
    "(If app/window are '?', infer them from the screenshot, e.g. \"Mail\", \"Microsoft Excel\", \"Google Chrome\".)",
    before.length ? `Before:\n${neigh('before', before)}` : '',
    after.length ? `After:\n${neigh('after', after)}` : '',
    '',
    `Low-trust OCR hint (may be garbled — the IMAGE is the source of truth): ${ocr || '(none)'}`,
    '',
    'Return ONLY a single JSON object (no markdown, no code fences, no prose) with EXACTLY these fields:',
    '{',
    '  "action": one of ["click","type","select","navigate","open","close","submit","save","copy","read","wait","other"] (use "other" if unsure),',
    '  "targetWidget": short label of the UI element acted on (optional),',
    '  "intent": why the user did it (optional),',
    '  "summary": one concise sentence describing the action,',
    '  "dataParams": object mapping keys (e.g. "amount","iban","reference","date","client","email_subject") to the EXACT verbatim value visible on screen,',
    '  "contextParams": {"app": "...", "window": "..."}  (the application + window/screen this frame is in — infer from the image if not given),',
    '  "evidence": [{"text": "<verbatim value you read>", "source": "model"}],',
    '  "confidence": number between 0 and 1',
    '}',
    'Read amounts, IBANs, references, dates, names and subjects VERBATIM from the image. Output JSON only.'
  ].filter(Boolean).join('\n')
}

function structurePrompt(input: StructureInput): string {
  const events = input.events
    .map(
      (e) =>
        `  - frameId=${e.frameId} action=${e.action} summary="${e.summary}" values=${JSON.stringify(e.dataParams)} app=${e.contextParams.app ?? '?'} window=${e.contextParams.window ?? '?'}`
    )
    .join('\n')

  return [
    'You are turning a sequence of observed UI events into a clear procedure for a NEW-EMPLOYEE handbook.',
    'Write it like steps you hand to someone on their first day — plain, imperative, complete.',
    '',
    `Activity: ${input.activityLabel}`,
    `Context: ${input.contextKey}`,
    '',
    'Observed events (chronological). Reuse each frameId as the step "screenshotRef":',
    events,
    '',
    'Return ONLY a single JSON object (no markdown, no code fences) with EXACTLY:',
    '{',
    '  "title": short task title,',
    '  "trigger": when/why you do this task (one sentence),',
    '  "steps": [{"action": imperative instruction, "targetWidget": optional, "screenshotRef": one of the frameIds above, "dataParams": optional {key: value}}],',
    '  "decisionRules": ["if X then Y", ...],',
    '  "inputs": [...],',
    '  "outputs": [...],',
    '  "gotchas": [...]',
    '}',
    'Output JSON only.'
  ].join('\n')
}

/* ----------------------------- CLI mechanics ---------------------------- */

/** Run `claude -p` headless, feeding the prompt on stdin (avoids ARG_MAX). Returns stdout. */
function callClaude(prompt: string, opts: { allowRead: boolean }, timeoutMs: number): Promise<string> {
  const args = ['-p', '--output-format', 'json']
  if (opts.allowRead) args.push('--allowedTools', 'Read')
  if (process.env.RELAY_CLAUDE_MODEL) args.push('--model', process.env.RELAY_CLAUDE_MODEL)

  return new Promise<string>((resolve, reject) => {
    // shell:true on Windows so the `claude` .cmd/.exe shim resolves (plain spawn ENOENTs).
    const child = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32' })
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error(`claude timed out after ${timeoutMs}ms`))
    }, timeoutMs)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else reject(new Error(`claude exited ${code}: ${err.trim().slice(0, 200)}`))
    })
    try {
      child.stdin.write(prompt)
      child.stdin.end()
    } catch {
      /* close handler will surface any failure */
    }
  })
}

/** Unwrap the `--output-format json` envelope (the `.result` text), then parse the model's JSON. */
function parseModelJson(stdout: string): unknown {
  const trimmed = stdout.trim()
  let text = trimmed
  try {
    const env = JSON.parse(trimmed) as { result?: unknown }
    if (env && typeof env === 'object' && typeof env.result === 'string') text = env.result
  } catch {
    /* not an envelope — treat stdout itself as the model text */
  }
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence?.[1]) text = fence[1]
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) text = text.slice(start, end + 1)
  return JSON.parse(text)
}

/* ------------------------------ coercion -------------------------------- */
// The model returns free-form JSON; coerce it onto the exact schema types so a stray field or
// an out-of-enum verb can never poison the pipeline. evidence.frameId is forced to the target.

function coerceDescribe(raw: unknown, frameId: string): DescribeOutput {
  const o = (raw ?? {}) as Record<string, unknown>
  const evidence = Array.isArray(o.evidence)
    ? (o.evidence as Array<Record<string, unknown>>)
        .filter((e) => e && typeof e.text === 'string' && (e.text as string).trim())
        .map((e) => ({ text: String(e.text).trim(), frameId, source: e.source === 'ocr' ? ('ocr' as const) : ('model' as const) }))
    : []
  return {
    action: ACTION_KINDS.has(o.action as string) ? (o.action as ActionKind) : 'other',
    targetWidget: str(o.targetWidget),
    intent: str(o.intent),
    summary: nonEmpty(o.summary) ?? 'Observed on-screen action',
    dataParams: asStringRecord(o.dataParams),
    contextParams: asStringRecord(o.contextParams),
    evidence,
    confidence: typeof o.confidence === 'number' ? clamp01(o.confidence) : 0.6
  }
}

function coerceStructure(raw: unknown, input: StructureInput, frameIds: Set<string>): StructureOutput {
  const o = (raw ?? {}) as Record<string, unknown>
  const orderedIds = input.events.map((e) => e.frameId)
  const steps: Step[] = (Array.isArray(o.steps) ? (o.steps as Array<Record<string, unknown>>) : []).map((s, i) => {
    const ref = typeof s.screenshotRef === 'string' && frameIds.has(s.screenshotRef) ? s.screenshotRef : orderedIds[i]
    return {
      action: nonEmpty(s.action) ?? 'Perform the next step',
      targetWidget: str(s.targetWidget),
      screenshotRef: ref,
      dataParams: isRecord(s.dataParams) ? asStringRecord(s.dataParams) : undefined
      // evidenceOcrSnippet + verifiedVerbatim are stamped by the pipeline (M3), not here.
    }
  })
  return {
    title: nonEmpty(o.title) ?? input.activityLabel,
    trigger: nonEmpty(o.trigger) ?? `When you need to ${input.activityLabel}`,
    steps: steps.length ? steps : input.events.map((e, i) => ({ action: e.summary, screenshotRef: orderedIds[i] })),
    decisionRules: asStringArray(o.decisionRules),
    inputs: asStringArray(o.inputs),
    outputs: asStringArray(o.outputs),
    gotchas: asStringArray(o.gotchas)
  }
}

/* ------------------------------- helpers -------------------------------- */

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}
function nonEmpty(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v : undefined
}
function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}
function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
function asStringRecord(v: unknown): Record<string, string> {
  if (!isRecord(v)) return {}
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v)) if (val != null && typeof val !== 'object') out[k] = String(val)
  return out
}
function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => String(x)) : []
}
function msg(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
function warn(s: string): void {
  console.warn(`⚠ claude-cli: ${s}`)
}
