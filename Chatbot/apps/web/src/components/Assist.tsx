import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Search,
  HelpCircle,
  Lightbulb,
  Database,
  CheckCircle2,
  AlertTriangle,
  Send,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Wand2,
  Loader2,
  CornerDownLeft,
  MapPin,
} from 'lucide-react'
import { retrieve } from '../lib/retriever'
import { startExec, choose, currentStep, type ExecState, type TraceEntry } from '../lib/executor'
import type { Playbook, PlaybookStep, StepKind } from '../types'
import { SourceChip, ConfidenceBadge, Pill, MotionCard } from './common'
import { useProgress } from '../store/progress'
import { apiHealthy, routeChoice, draftReply, type DraftResult } from '../lib/llmExecutor'
import { COSMINA, JACOB } from '../data/persona'

const SUGGESTIONS = [
  'Does your compliance package include ESG-linked structured products?',
  'A new SFDR factor was announced — does it affect our data?',
]

const STEP_META: Record<
  StepKind,
  { icon: typeof HelpCircle; tint: string; node: string; rail: string; label: string }
> = {
  clarify: {
    icon: HelpCircle,
    tint: 'text-sky-300',
    node: 'border-sky-400/40 bg-sky-400/15 text-sky-300',
    rail: 'from-sky-400/50',
    label: 'Jacob asks',
  },
  reasoning: {
    icon: Lightbulb,
    tint: 'text-amber-300',
    node: 'border-amber-400/40 bg-amber-400/15 text-amber-300',
    rail: 'from-amber-400/50',
    label: 'Reasoning',
  },
  lookup: {
    icon: Database,
    tint: 'text-violet-300',
    node: 'border-violet-400/40 bg-violet-400/15 text-violet-300',
    rail: 'from-violet-400/50',
    label: 'Reference-data lookup',
  },
  answer: {
    icon: CheckCircle2,
    tint: 'text-emerald-300',
    node: 'border-emerald-400/50 bg-emerald-400/15 text-emerald-300',
    rail: 'from-emerald-400/50',
    label: 'Resolution',
  },
  escalate: {
    icon: AlertTriangle,
    tint: 'text-orange-300',
    node: 'border-orange-400/50 bg-orange-400/15 text-orange-300',
    rail: 'from-orange-400/50',
    label: 'Escalate',
  },
}

export function Assist() {
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState('')
  const [playbook, setPlaybook] = useState<Playbook | null>(null)
  const [confidence, setConfidence] = useState(0)
  const [exec, setExec] = useState<ExecState | null>(null)
  const [noMatch, setNoMatch] = useState(false)

  // LLM executor (apps/api) — only surfaced when the API has a key configured.
  const [aiAvailable, setAiAvailable] = useState(false)
  const [aiMode, setAiMode] = useState(false)
  const [routing, setRouting] = useState(false)
  const [routeError, setRouteError] = useState<string | null>(null)

  useEffect(() => {
    apiHealthy().then((ok) => {
      setAiAvailable(ok)
      if (ok) setAiMode(true)
    })
  }, [])

  function run(q: string) {
    const text = q.trim()
    if (!text) return
    setQuery(text)
    setAsked(text)
    const res = retrieve(text)
    if (!res.playbook) {
      setPlaybook(null)
      setExec(null)
      setNoMatch(true)
      return
    }
    setNoMatch(false)
    setPlaybook(res.playbook)
    setConfidence(res.confidence)
    setExec(startExec(res.playbook))
  }

  function reset() {
    setPlaybook(null)
    setExec(null)
    setQuery('')
    setNoMatch(false)
    setRouteError(null)
  }

  // Map the user's free-text answer to a branch via Claude, then advance the graph.
  async function answerFreeText(step: PlaybookStep, text: string) {
    if (!text.trim()) return
    setRouting(true)
    setRouteError(null)
    try {
      const { optionId } = await routeChoice(asked, step, text)
      setExec((s) => (s ? choose(s, optionId) : s))
    } catch (e: any) {
      setRouteError(e?.message ?? 'Routing failed')
    } finally {
      setRouting(false)
    }
  }

  const active = currentStep(exec ?? ({} as ExecState))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-base ring-1 ring-white/10">
            {COSMINA.avatar}
          </span>
          <div>
            <h1 className="text-xl font-bold text-white">Ask Jacob</h1>
            <p className="text-sm text-slate-400">
              {COSMINA.name} → {JACOB.name}'s captured knowledge
            </p>
          </div>
        </div>
        {aiAvailable && (
          <button
            onClick={() => setAiMode((m) => !m)}
            className={`chip border transition ${
              aiMode
                ? 'border-brand-500/50 bg-brand-500/15 text-brand-100'
                : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
            }`}
            title="Use Claude to route free-text answers and explain the case"
          >
            <Wand2 size={13} /> AI {aiMode ? 'on' : 'off'}
          </button>
        )}
      </div>

      {/* Query bar */}
      <div className="glass-strong glass-hl rounded-2xl shadow-card transition focus-within:ring-2 focus-within:ring-brand-500/40">
        <div className="flex items-center gap-3 p-3">
          <Search size={18} className="ml-2 shrink-0 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run(query)}
            placeholder="Paste the client's question…"
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <button className="btn-primary" onClick={() => run(query)}>
            <Send size={15} /> Ask
          </button>
        </div>
      </div>

      {!exec && !noMatch && (
        <div className="flex flex-wrap gap-2">
          <span className="self-center text-xs text-slate-500">Try:</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => run(s)}
              className="chip border border-white/10 bg-white/[0.04] text-slate-300 transition hover:-translate-y-px hover:border-brand-500/40 hover:text-white"
            >
              <Sparkles size={12} className="text-brand-400" /> {s}
            </button>
          ))}
        </div>
      )}

      {noMatch && (
        <MotionCard className="p-6 text-center">
          <AlertTriangle className="mx-auto mb-2 text-amber-300" />
          <p className="mx-auto max-w-md text-sm text-slate-300">
            No captured playbook covers this yet. In the real product, Relay would flag the gap and route
            you to a human expert — never guess.
          </p>
          <button className="btn-ghost mx-auto mt-4" onClick={reset}>
            <RotateCcw size={14} /> Try another question
          </button>
        </MotionCard>
      )}

      {/* Retrieved playbook header */}
      {playbook && (
        <MotionCard className="overflow-hidden">
          <div className="relative p-5">
            <div className="absolute right-0 top-0 h-24 w-40 rounded-full bg-brand-500/15 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="kicker flex items-center gap-1.5 text-brand-300">
                  <ShieldCheck size={13} /> Matched playbook
                </div>
                <div className="mt-1 text-lg font-bold text-white">{playbook.title}</div>
                <div className="text-xs text-slate-400">
                  Captured from {playbook.expert} · {playbook.role}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Pill tone="slate">retrieval {Math.round(confidence * 100)}%</Pill>
                <Pill tone="red">{playbook.sensitivity}</Pill>
                <button className="btn-ghost !px-3 !py-2" onClick={reset} title="Start over">
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>
          </div>
        </MotionCard>
      )}

      {/* Step-by-step trace */}
      {exec && (
        <div className="relative">
          <AnimatePresence initial={false}>
            {exec.trace.map((entry, i) => (
              <StepRow
                key={`${entry.step.id}-${i}`}
                step={entry.step}
                index={i}
                isLast={i === exec.trace.length - 1 && !!active}
                chosenLabel={entry.chosenLabel}
                isActive={
                  active?.id === entry.step.id && entry.step.kind === 'clarify' && !entry.chosenLabel
                }
                onChoose={(optId) => setExec((s) => (s ? choose(s, optId) : s))}
                aiMode={aiMode}
                routing={routing}
                routeError={routeError}
                onFreeText={answerFreeText}
              />
            ))}
          </AnimatePresence>

          {!active && (
            <FinalActions
              playbook={playbook!}
              question={asked}
              trace={exec.trace}
              aiMode={aiMode}
            />
          )}
        </div>
      )}
    </div>
  )
}

function StepRow({
  step,
  index,
  isLast,
  chosenLabel,
  isActive,
  onChoose,
  aiMode = false,
  routing = false,
  routeError = null,
  onFreeText,
}: {
  step: PlaybookStep
  index: number
  isLast: boolean
  chosenLabel?: string
  isActive: boolean
  onChoose: (optionId: string) => void
  aiMode?: boolean
  routing?: boolean
  routeError?: string | null
  onFreeText?: (step: PlaybookStep, text: string) => void
}) {
  const meta = STEP_META[step.kind]
  const Icon = meta.icon
  const terminal = step.kind === 'answer' || step.kind === 'escalate'

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.21, 0.8, 0.35, 1] }}
      className="relative flex gap-4"
    >
      {/* Rail: node + connector */}
      <div className="relative flex w-9 flex-col items-center">
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.05 }}
          className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${meta.node} ${
            isActive ? 'animate-pulse-ring' : ''
          } ${terminal ? 'shadow-glow-emerald' : ''}`}
        >
          <Icon size={16} />
        </motion.span>
        <motion.span
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.4, delay: 0.18 }}
          style={{ transformOrigin: 'top' }}
          className={`mt-1 w-px flex-1 origin-top bg-gradient-to-b ${meta.rail} to-white/5 ${
            isLast ? 'opacity-0' : ''
          }`}
        />
      </div>

      {/* Card */}
      <div className="min-w-0 flex-1 pb-3">
        <div
          className={`glass-strong glass-hl rounded-2xl p-5 shadow-card transition ${
            isActive ? 'ring-2 ring-sky-400/50' : ''
          } ${
            step.kind === 'answer'
              ? 'ring-1 ring-emerald-400/40'
              : step.kind === 'escalate'
                ? 'ring-1 ring-orange-400/40'
                : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold uppercase tracking-wide ${meta.tint}`}>
              {meta.label}
            </span>
          </div>

          <p
            className={`mt-2.5 ${
              terminal ? 'text-base font-semibold text-white' : 'text-[15px] leading-relaxed text-white'
            }`}
          >
            {step.prompt}
          </p>

          {step.reasoning && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border-l-2 border-white/15 bg-white/[0.02] py-2 pl-3 pr-3">
              <Lightbulb size={13} className="mt-0.5 shrink-0 text-amber-300/80" />
              <p className="text-sm leading-relaxed text-slate-400">{step.reasoning}</p>
            </div>
          )}

          {terminal && step.outcome && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mt-3 overflow-hidden rounded-xl border border-emerald-400/25 bg-gradient-to-b from-emerald-400/[0.08] to-ink-950/40 p-4"
            >
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
                <Sparkles size={12} /> Drafted reply
              </div>
              <p className="text-sm leading-relaxed text-slate-100">{step.outcome}</p>
            </motion.div>
          )}

          {(step.sourceIds?.length || step.confidence) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ConfidenceBadge level={step.confidence} />
              {step.sourceIds?.map((id) => <SourceChip key={id} chunkId={id} />)}
            </div>
          )}

          {step.kind === 'clarify' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {step.options?.map((o) => {
                const picked = chosenLabel === o.label
                return (
                  <button
                    key={o.id}
                    disabled={!isActive}
                    onClick={() => onChoose(o.id)}
                    className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-150 ${
                      picked
                        ? 'border-brand-500/60 bg-brand-500/15 text-white'
                        : isActive
                          ? 'border-white/15 bg-white/5 text-slate-200 hover:-translate-y-px hover:border-sky-400/50 hover:bg-white/10 hover:shadow-glow-sky'
                          : 'cursor-default border-white/10 bg-white/[0.02] text-slate-500'
                    }`}
                  >
                    {picked && <Check size={13} className="mr-1 inline" />}
                    {o.label}
                  </button>
                )
              })}
            </div>
          )}

          {/* AI mode: answer in your own words, Claude routes it to a branch */}
          {step.kind === 'clarify' && isActive && aiMode && onFreeText && (
            <FreeTextRouter
              routing={routing}
              error={routeError}
              onSubmit={(text) => onFreeText(step, text)}
            />
          )}
        </div>
      </div>
    </motion.div>
  )
}

function FreeTextRouter({
  routing,
  error,
  onSubmit,
}: {
  routing: boolean
  error: string | null
  onSubmit: (text: string) => void
}) {
  const [text, setText] = useState('')
  const submit = () => {
    if (!text.trim() || routing) return
    onSubmit(text)
    setText('')
  }
  return (
    <div className="mt-3">
      <div className="flex items-center gap-2 rounded-xl border border-brand-500/25 bg-brand-500/[0.06] p-2">
        <Wand2 size={14} className="ml-1 shrink-0 text-brand-300" />
        <input
          value={text}
          disabled={routing}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="…or answer in your own words"
          className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
        />
        <button
          onClick={submit}
          disabled={routing || !text.trim()}
          className="chip border border-brand-500/40 bg-brand-500/15 text-brand-100 disabled:opacity-40"
        >
          {routing ? <Loader2 size={13} className="animate-spin" /> : <CornerDownLeft size={13} />}
          {routing ? 'Routing…' : 'Route'}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-rose-300">{error}</p>}
    </div>
  )
}

function FinalActions({
  playbook,
  question,
  trace,
  aiMode,
}: {
  playbook: Playbook
  question: string
  trace: TraceEntry[]
  aiMode: boolean
}) {
  const [copied, setCopied] = useState(false)
  const [working, setWorking] = useState(false)
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const [draftError, setDraftError] = useState<string | null>(null)
  const { addXp, recordResolution, awardBadge, bumpCompetency } = useProgress()

  useEffect(() => {
    addXp(25)
    recordResolution()
    awardBadge('first-resolution')
    bumpCompetency(playbook.topic, 40)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function explain() {
    setWorking(true)
    setDraftError(null)
    try {
      setDraft(await draftReply(question, playbook, trace))
    } catch (e: any) {
      setDraftError(e?.message ?? 'Request failed')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="ml-[52px] space-y-3">
      {/* minimal resolution log */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Check size={14} className="text-emerald-400" /> Logged with sources · +25 XP
      </div>

      {aiMode && !draft && (
        <button className="btn-ghost" onClick={explain} disabled={working}>
          {working ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
          {working ? 'Working…' : 'Explain this case & where to verify'}
        </button>
      )}
      {draftError && <p className="text-xs text-rose-300">{draftError}</p>}

      {draft && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
        >
          <div className="kicker flex items-center gap-1.5 text-brand-300">
            <Sparkles size={12} /> The case, explained
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-100">{draft.reply}</p>

          {draft.whereToVerify?.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Where to verify
              </div>
              <ul className="mt-2 space-y-2">
                {draft.whereToVerify.map((w, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-brand-400" /> {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ConfidenceBadge level={draft.confidence} />
            {draft.citedChunkIds.map((id) => (
              <SourceChip key={id} chunkId={id} />
            ))}
            <button
              className="btn-ghost ml-auto !py-1.5"
              onClick={() => {
                navigator.clipboard?.writeText(draft.reply).catch(() => {})
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  )
}
