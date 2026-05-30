import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Sparkles,
  X,
  Send,
  Search,
  Wand2,
  Loader2,
  RotateCcw,
  HelpCircle,
  Lightbulb,
  Database,
  CheckCircle2,
  AlertTriangle,
  MapPin,
} from 'lucide-react'
import { retrieve } from '../lib/retriever'
import { startExec, choose, currentStep, type ExecState } from '../lib/executor'
import type { Playbook, StepKind } from '../types'
import { apiHealthy, draftReply, type DraftResult } from '../lib/llmExecutor'
import { SourceChip, ConfidenceBadge } from './common'

const SUGGESTIONS = [
  'Does your compliance package include ESG-linked structured products?',
  'A new SFDR factor was announced — does it affect our data?',
]

const STEP_ICON: Record<StepKind, typeof HelpCircle> = {
  clarify: HelpCircle,
  reasoning: Lightbulb,
  lookup: Database,
  answer: CheckCircle2,
  escalate: AlertTriangle,
}

// Always-available Relay overlay — pinned bottom-right on every page so the user
// can ask Jacob without leaving whatever they're working on.
export function RelayLauncher() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState('')
  const [exec, setExec] = useState<ExecState | null>(null)
  const [pb, setPb] = useState<Playbook | null>(null)
  const [noMatch, setNoMatch] = useState(false)
  const [ai, setAi] = useState(false)
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    apiHealthy().then(setAi)
  }, [])

  function run(q: string) {
    const t = q.trim()
    if (!t) return
    setQuery(t)
    setAsked(t)
    setDraft(null)
    const r = retrieve(t)
    if (!r.playbook) {
      setPb(null)
      setExec(null)
      setNoMatch(true)
      return
    }
    setNoMatch(false)
    setPb(r.playbook)
    setExec(startExec(r.playbook))
  }

  function reset() {
    setExec(null)
    setPb(null)
    setQuery('')
    setNoMatch(false)
    setDraft(null)
  }

  async function explain() {
    if (!pb || !exec) return
    setWorking(true)
    try {
      setDraft(await draftReply(asked, pb, exec.trace))
    } catch {
      /* ignore */
    } finally {
      setWorking(false)
    }
  }

  const active = currentStep(exec ?? ({} as ExecState))
  const finished = exec && !active
  const terminal = finished ? exec!.trace[exec!.trace.length - 1]?.step : null

  return (
    <>
      {/* launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-brand-500 px-4 py-3 text-sm font-semibold text-white shadow-card-lg transition-colors hover:bg-brand-600"
      >
        {open ? <X size={18} /> : <Sparkles size={18} />} {open ? 'Close' : 'Ask Relay'}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="fixed bottom-24 right-6 z-50 flex max-h-[72vh] w-[384px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-950/95 shadow-card-lg backdrop-blur-xl"
          >
            {/* header */}
            <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-brand-500 text-xs font-extrabold text-white">
                R
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold text-white">Relay</div>
                <div className="text-[11px] text-slate-400">Jacob's knowledge, on tap</div>
              </div>
              {exec && (
                <button onClick={reset} className="text-slate-500 transition hover:text-white" title="New question">
                  <RotateCcw size={15} />
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-slate-500 transition hover:text-white">
                <X size={16} />
              </button>
            </div>

            {/* body */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {!exec && !noMatch && (
                <div className="space-y-2">
                  <p className="px-1 text-xs text-slate-400">Ask about coverage, a regulation, an attribute…</p>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => run(s)}
                      className="w-full rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-left text-xs text-slate-300 transition hover:border-brand-500/40 hover:text-white"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {noMatch && (
                <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-slate-300">
                  No captured playbook covers this yet — Relay would route you to a human expert rather than guess.
                </div>
              )}

              {exec?.trace.map((entry, i) => {
                const Icon = STEP_ICON[entry.step.kind]
                const isActive =
                  active?.id === entry.step.id && entry.step.kind === 'clarify' && !entry.chosenLabel
                return (
                  <div key={`${entry.step.id}-${i}`} className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Icon size={11} /> {entry.step.kind === 'clarify' ? 'Jacob asks' : entry.step.kind}
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-white">{entry.step.prompt}</p>
                    {entry.step.kind === 'clarify' && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {entry.step.options?.map((o) => {
                          const picked = entry.chosenLabel === o.label
                          return (
                            <button
                              key={o.id}
                              disabled={!isActive}
                              onClick={() => setExec((s) => (s ? choose(s, o.id) : s))}
                              className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                                picked
                                  ? 'border-brand-500/60 bg-brand-500/15 text-white'
                                  : isActive
                                    ? 'border-white/15 bg-white/5 text-slate-200 hover:border-sky-400/50'
                                    : 'cursor-default border-white/10 text-slate-500'
                              }`}
                            >
                              {o.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {entry.step.sourceIds && entry.step.sourceIds.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {entry.step.sourceIds.map((id) => (
                          <SourceChip key={id} chunkId={id} />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}

              {finished && (
                <div className="rounded-lg border border-brand-500/25 bg-brand-500/[0.08] p-3">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brand-200">
                    <CheckCircle2 size={11} /> Answer
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-100">
                    {draft?.reply ?? terminal?.outcome}
                  </p>

                  {draft?.whereToVerify && draft.whereToVerify.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {draft.whereToVerify.map((w, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300">
                          <MapPin size={12} className="mt-0.5 shrink-0 text-brand-400" /> {w}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ConfidenceBadge level={draft?.confidence ?? terminal?.confidence} />
                    {(draft?.citedChunkIds ?? terminal?.sourceIds ?? []).map((id) => (
                      <SourceChip key={id} chunkId={id} />
                    ))}
                  </div>

                  {ai && !draft && (
                    <button
                      onClick={explain}
                      disabled={working}
                      className="btn-ghost mt-2.5 w-full !py-1.5 text-xs"
                    >
                      {working ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                      {working ? 'Working…' : 'Explain & where to verify'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* input */}
            <div className="border-t border-white/10 p-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5">
                <Search size={15} className="shrink-0 text-slate-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && run(query)}
                  placeholder="Ask Jacob…"
                  className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
                <button onClick={() => run(query)} className="text-brand-400 transition hover:text-brand-300">
                  <Send size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
