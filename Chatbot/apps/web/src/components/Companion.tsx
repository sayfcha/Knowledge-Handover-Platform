import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Sparkles,
  Wand2,
  Loader2,
  CornerDownLeft,
  Check,
  HelpCircle,
  Lightbulb,
  Database,
  CheckCircle2,
  AlertTriangle,
  Send,
} from 'lucide-react'
import { retrieve } from '../lib/retriever'
import { startExec, choose, currentStep, type ExecState } from '../lib/executor'
import type { StepKind } from '../types'
import { apiHealthy, draftReply, type DraftResult } from '../lib/llmExecutor'
import { COSMINA } from '../data/persona'
import { SourceChip, ConfidenceBadge } from './common'

interface Scenario {
  id: string
  label: string
  sender: { name: string; org: string; initials: string; time: string }
  question: string
}

const SCENARIOS: Scenario[] = [
  {
    id: 'coverage',
    label: 'Coverage call',
    sender: { name: 'Mark Jensen', org: 'Wealth Platform', initials: 'MJ', time: '09:41' },
    question: 'Does your compliance package include ESG-linked structured products?',
  },
  {
    id: 'reg',
    label: 'Reg update',
    sender: { name: 'Daniel Roth', org: 'Risk Team', initials: 'DR', time: '08:15' },
    question: 'A new SFDR disclosure factor was just published — does it affect the data we deliver?',
  },
]

const STEP_ICON: Record<StepKind, typeof HelpCircle> = {
  clarify: HelpCircle,
  reasoning: Lightbulb,
  lookup: Database,
  answer: CheckCircle2,
  escalate: AlertTriangle,
}

export function Companion() {
  const [seedIdx, setSeedIdx] = useState(0)
  const [exec, setExec] = useState<ExecState | null>(null)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const [drafting, setDrafting] = useState(false)
  const [reply, setReply] = useState('')
  const playbookRef = useRef<ReturnType<typeof retrieve> | null>(null)

  const scenario = SCENARIOS[seedIdx]

  useEffect(() => {
    apiHealthy().then(setAiAvailable)
  }, [])

  // (Re)load whenever the scenario changes.
  useEffect(() => {
    const res = retrieve(scenario.question)
    playbookRef.current = res
    setExec(res.playbook ? startExec(res.playbook) : null)
    setDraft(null)
    setDrafting(false)
    setReply('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedIdx])

  const active = currentStep(exec ?? ({} as ExecState))
  const finished = exec && !active
  const terminal = finished ? exec!.trace[exec!.trace.length - 1]?.step : null

  // auto-draft on resolution
  useEffect(() => {
    if (!finished || draft || drafting) return
    const pb = playbookRef.current?.playbook
    if (aiAvailable && pb) {
      setDrafting(true)
      draftReply(scenario.question, pb, exec!.trace)
        .then(setDraft)
        .catch(() => setDraft(null))
        .finally(() => setDrafting(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, aiAvailable])

  const replyText = draft?.reply ?? terminal?.outcome ?? ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker text-brand-300">Companion</div>
          <h1 className="text-2xl font-extrabold text-white">Relay rides along</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            No tab-switching. Relay sits beside Cosmina's real tools and answers the moment a question lands.
          </p>
        </div>
        {/* scenario switcher */}
        <div className="flex gap-1.5">
          {SCENARIOS.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setSeedIdx(i)}
              className={`chip border transition ${
                i === seedIdx
                  ? 'border-brand-500/50 bg-brand-500/15 text-brand-100'
                  : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* faux workspace: real tool (light) + docked Relay (dark) */}
      <div className="flex h-[70vh] overflow-hidden rounded-2xl border border-white/10 shadow-card-lg">
        {/* ── Microsoft Teams (mock) ── */}
        <div className="hidden flex-1 flex-col bg-slate-100 text-slate-800 md:flex">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
            <span className="grid h-6 w-6 place-items-center rounded bg-[#5b5fc7] text-[11px] font-bold text-white">
              T
            </span>
            <span className="text-sm font-semibold text-slate-700">Microsoft Teams</span>
            <span className="ml-2 truncate text-xs text-slate-400">
              Compliance › {scenario.sender.name}
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {/* incoming message */}
            <div className="flex items-start gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-300 text-xs font-bold text-slate-600">
                {scenario.sender.initials}
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  {scenario.sender.name} · {scenario.sender.org} · {scenario.sender.time}
                </div>
                <div className="mt-1 max-w-md rounded-2xl rounded-tl-sm bg-white p-3 text-sm shadow-sm">
                  {scenario.question}
                </div>
              </div>
            </div>

            {/* Cosmina's reply, once inserted */}
            <AnimatePresence>
              {reply && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start justify-end gap-2.5"
                >
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-500">{COSMINA.name} · You · now</div>
                    <div className="mt-1 max-w-md rounded-2xl rounded-tr-sm bg-[#e7e9fb] p-3 text-left text-sm text-slate-800 shadow-sm">
                      {reply}
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#5b5fc7]">
                        <Sparkles size={10} /> drafted with Relay
                      </div>
                    </div>
                  </div>
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#5b5fc7] text-sm">
                    {COSMINA.avatar}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* reply box */}
          <div className="border-t border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <input
                value={reply}
                readOnly
                placeholder={`Reply to ${scenario.sender.name.split(' ')[0]}…`}
                className="flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
              />
              <Send size={15} className={reply ? 'text-[#5b5fc7]' : 'text-slate-300'} />
            </div>
          </div>
        </div>

        {/* ── Relay companion (docked) ── */}
        <div className="flex w-full flex-col bg-ink-950/80 backdrop-blur-xl md:w-[380px] md:border-l md:border-white/10">
          <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-extrabold text-white shadow-glow">
              R
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-white">Relay</div>
              <div className="text-[10px] text-slate-400">rides along · no tab switch</div>
            </div>
            {aiAvailable && (
              <span className="chip border border-brand-500/30 bg-brand-500/10 text-[10px] text-brand-100">
                <Wand2 size={11} /> AI
              </span>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <div className="rounded-xl border border-sky-400/20 bg-sky-400/[0.06] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                Detected a question
              </div>
              <p className="mt-1 text-sm text-slate-200">"{scenario.question}"</p>
            </div>

            {/* compact reasoning trace */}
            {exec?.trace.map((entry, i) => {
              const Icon = STEP_ICON[entry.step.kind]
              const isActive =
                active?.id === entry.step.id && entry.step.kind === 'clarify' && !entry.chosenLabel
              return (
                <div
                  key={`${entry.step.id}-${i}`}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Icon size={12} /> {entry.step.kind === 'clarify' ? 'Jacob asks' : entry.step.kind}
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
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                              picked
                                ? 'border-brand-500/60 bg-brand-500/15 text-white'
                                : isActive
                                  ? 'border-white/15 bg-white/5 text-slate-200 hover:border-sky-400/50'
                                  : 'cursor-default border-white/10 text-slate-500'
                            }`}
                          >
                            {picked && <Check size={11} className="mr-1 inline" />}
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

            {/* draft */}
            {finished && (
              <div className="rounded-xl border border-brand-500/25 bg-gradient-to-b from-brand-500/[0.1] to-ink-950/40 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-200">
                  {drafting ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  {drafting ? 'Drafting…' : 'Suggested reply'}
                </div>
                {!drafting && (
                  <>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-slate-100">{replyText}</p>
                    {draft && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <ConfidenceBadge level={draft.confidence} />
                        {draft.citedChunkIds.map((id) => (
                          <SourceChip key={id} chunkId={id} />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* insert action */}
          <div className="border-t border-white/10 p-3">
            <button
              disabled={!finished || drafting || !replyText}
              onClick={() => setReply(replyText)}
              className="btn-primary w-full !py-2.5 disabled:opacity-40"
            >
              <CornerDownLeft size={15} /> Insert into Teams reply
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
