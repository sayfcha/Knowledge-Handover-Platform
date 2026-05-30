/**
 * Handbook builder — consolidates a session's SOPs into ONE living job-process handbook.
 *
 * Why deterministic (no extra LLM call): the intelligence already happened upstream (the VLM
 * perceived each frame, the LLM structured each activity). A session that crosses apps —
 * Jacob reading a client email, then executing the process in Excel — naturally yields several
 * SOPs in chronological order; we stitch them into one onboarding doc (the email becomes the
 * trigger/context, the spreadsheet work becomes the procedure). Offline-safe and idempotent.
 */
import { type AnalysisResult } from './pipeline'
import { type Sop } from './schemas'

export interface Handbook {
  slug: string
  category: string
  title: string
  trigger: string
  markdown: string
  steps: Array<{ n: number; action: string; values?: Record<string, string>; screenshotRef?: string }>
  values: Record<string, string>
}

export function buildHandbook(result: AnalysisResult): Handbook {
  const sops = result.sops
  // The "job process" is the richest SOP (most steps) — usually the execution app (Excel),
  // not the short email-reading context that precedes it.
  const main = sops.reduce<Sop | undefined>((a, b) => (b.steps.length > (a?.steps.length ?? -1) ? b : a), undefined)
  const title = main?.title ?? `Job process — ${result.sessionId}`
  const category = main?.contextParams.app ?? 'general'
  const slug = slugify(title)
  const trigger = sops[0]?.trigger ?? main?.trigger ?? 'When this task is required.'

  const values: Record<string, string> = {}
  for (const s of sops) for (const [k, v] of Object.entries(s.dataParams)) if (!(k in values)) values[k] = v

  // Per-frame app/window from the events, so the procedure can be sectioned by app even when
  // the whole recording is one window (e.g. a video with no app metadata — the VLM infers it).
  const ctxOf = new Map<string, { app?: string; window?: string }>()
  for (const ev of result.events) ctxOf.set(ev.frameId, { app: ev.contextParams.app, window: ev.contextParams.window })

  const steps: Handbook['steps'] = []
  const lines: string[] = [
    `# ${title}`,
    '',
    `> Job-process handbook reconstructed from a screen recording (${result.providerName} ${result.providerVersion}). Category: **${category}**.`,
    '',
    '## When you do this',
    trigger,
    '',
    '## The procedure'
  ]

  let n = 0
  let lastCtx = ''
  for (const sop of sops) {
    for (const st of sop.steps) {
      const meta = (st.screenshotRef && ctxOf.get(st.screenshotRef)) || sop.contextParams
      const ctx = meta.window ? `${meta.app ?? ''} — ${meta.window}`.replace(/^ — /, '').trim() : meta.app ?? ''
      if (ctx && ctx !== lastCtx) {
        lines.push('', `**In ${ctx}:**`)
        lastCtx = ctx
      }
      n += 1
      const vals =
        st.dataParams && Object.keys(st.dataParams).length
          ? '  ' + Object.entries(st.dataParams).map(([k, v]) => `\`${k}: ${v}\``).join(' · ')
          : ''
      const ref = st.screenshotRef ? ` _(frame ${st.screenshotRef})_` : ''
      const flag = st.verifiedVerbatim === false ? ' ⚠ confirm value' : ''
      lines.push(`${n}. ${st.action}${vals}${ref}${flag}`)
      steps.push({ n, action: st.action, values: st.dataParams, screenshotRef: st.screenshotRef })
    }
  }

  if (Object.keys(values).length) {
    lines.push('', '## Data involved')
    for (const [k, v] of Object.entries(values)) lines.push(`- **${k}**: ${v}`)
  }
  const rules = uniq(sops.flatMap((s) => s.decisionRules))
  if (rules.length) {
    lines.push('', '## Decision rules')
    for (const r of rules) lines.push(`- ${r}`)
  }
  const gotchas = uniq(sops.flatMap((s) => s.gotchas))
  if (gotchas.length) {
    lines.push('', '## Gotchas')
    for (const g of gotchas) lines.push(`- ${g}`)
  }
  lines.push('')

  return { slug, category, title, trigger, markdown: lines.join('\n'), steps, values }
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'job-process'
}

function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)]
}
