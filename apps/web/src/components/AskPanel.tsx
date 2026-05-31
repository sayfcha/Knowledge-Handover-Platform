import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Search,
  Send,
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
import { COSMINA } from '../data/persona'
import { SourceChip, SourceChips, ConfidenceBadge, dedupeSourceIds } from './common'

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

export function AskPanel() {
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState('')
  const [exec, setExec] = useState<ExecState | null>(null)
  const [pb, setPb] = useState<Playbook | null>(null)
  const [noMatch, setNoMatch] = useState(false)
  const [ai, setAi] = useState(false)
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const [working, setWorking] = useState(false)
  const [thinking, setThinking] = useState(false) // chatbot "typing…" between send and reply
  const bodyRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    apiHealthy().then(setAi)
  }, [])

  // Auto-scroll to the newest content whenever a step, the answer, or the draft appears,
  // so boxes that render below the fold come into view automatically.
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })
  }, [exec?.trace.length, draft, working, noMatch, thinking])

  function run(q: string) {
    const t = q.trim()
    if (!t) return
    setAsked(t)
    setQuery('')
    setDraft(null)
    // Show a brief chatbot typing animation, then reveal Jacob's response.
    setExec(null)
    setNoMatch(false)
    setThinking(true)
    window.setTimeout(() => {
      const r = retrieve(t)
      setThinking(false)
      if (!r.playbook) {
        setPb(null)
        setExec(null)
        setNoMatch(true)
        return
      }
      setPb(r.playbook)
      setExec(startExec(r.playbook))
    }, 900)
  }

  function reset() {
    setExec(null)
    setPb(null)
    setQuery('')
    setNoMatch(false)
    setDraft(null)
    setThinking(false)
    setAsked('')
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
    <div className="flex h-full flex-col">
      {/* body */}
      <div ref={bodyRef} className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {!exec && !noMatch && !thinking && !asked && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.06] text-sm">
                {COSMINA.avatar}
              </span>
              Suggested prompts
            </div>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => run(s)}
                className="w-full rounded-lg border border-white/10 bg-white/[0.03] p-3 text-left text-[14px] text-slate-300 transition hover:border-brand-500/40 hover:text-white"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* the user's question as a chat bubble */}
        {asked && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm border border-brand-500/30 bg-brand-500/15 px-3 py-2 text-[14px] text-white"
          >
            {asked}
          </motion.div>
        )}

        {/* chatbot typing animation while Jacob "thinks" */}
        {thinking && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-sm">
              🧑🏻‍🦳
            </span>
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.04] px-3 py-2.5">
              <Dot delay={0} />
              <Dot delay={0.15} />
              <Dot delay={0.3} />
            </div>
          </motion.div>
        )}

        {noMatch && (
          <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-slate-300">
            No captured playbook covers this yet — Relay would route you to a human expert rather than guess.
          </div>
        )}

        {exec?.trace
          .filter((entry) => entry.step.kind !== 'reasoning')
          .map((entry, i) => {
          const Icon = STEP_ICON[entry.step.kind]
          const isActive =
            active?.id === entry.step.id && entry.step.kind === 'clarify' && !entry.chosenLabel
          return (
            <motion.div
              key={`${entry.step.id}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Icon size={12} /> {entry.step.kind === 'clarify' ? 'Jacob asks' : entry.step.kind}
              </div>
              <p className="mt-1 text-[15px] leading-snug text-white">{entry.step.prompt}</p>
              {entry.step.kind === 'clarify' && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entry.step.options?.map((o) => {
                    const picked = entry.chosenLabel === o.label
                    return (
                      <button
                        key={o.id}
                        disabled={!isActive}
                        onClick={() => setExec((s) => (s ? choose(s, o.id) : s))}
                        className={`rounded-md border px-2.5 py-1.5 text-[13px] font-medium transition ${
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
                <SourceChips ids={entry.step.sourceIds} />
              )}
            </motion.div>
          )
        })}

        {finished && (
          <div className="rounded-lg border border-brand-500/25 bg-brand-500/[0.08] p-3">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-brand-200">
              <CheckCircle2 size={12} /> Answer
            </div>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate-100">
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
              {dedupeSourceIds(draft?.citedChunkIds ?? terminal?.sourceIds ?? []).map((id) => (
                <SourceChip key={id} chunkId={id} />
              ))}
            </div>

            {ai && !draft && (
              <button onClick={explain} disabled={working} className="btn-ghost mt-2.5 w-full !py-1.5 text-xs">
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
          {exec && (
            <button onClick={reset} className="text-slate-500 transition hover:text-white" title="New question">
              <RotateCcw size={15} />
            </button>
          )}
          <button onClick={() => run(query)} className="text-brand-400 transition hover:text-brand-300">
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

// A single pulsing dot for the "typing…" indicator.
function Dot({ delay }: { delay: number }) {
  return (
    <motion.span
      className="block h-1.5 w-1.5 rounded-full bg-slate-300"
      animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
      transition={{ duration: 0.9, repeat: Infinity, delay, ease: 'easeInOut' }}
    />
  )
}
