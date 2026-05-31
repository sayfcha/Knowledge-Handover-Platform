import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import {
  Check,
  X,
  ArrowRight,
  Trophy,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  Lightbulb,
  MessageCircle,
  Star,
  Target,
  Zap,
} from 'lucide-react'
import { SCENARIOS } from '../data/scenarios'
import { COSMINA } from '../data/persona'
import type { Scenario, Challenge } from '../types'
import { SourceChip, Pill, MotionCard } from './common'
import { useProgress } from '../store/progress'

const DIFF_TONE: Record<Scenario['difficulty'], string> = {
  Starter: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  Core: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'Edge case': 'border-brand-500/40 bg-brand-500/15 text-brand-100',
}

export function Train() {
  const [active, setActive] = useState<Scenario | null>(null)
  const { completedScenarios } = useProgress()

  if (active) return <ConversationRunner scenario={active} onExit={() => setActive(null)} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker text-brand-300">Train</div>
        <h1 className="mt-1 text-2xl font-extrabold text-white">Build the reflex</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">
          Practice on real cases — live, in a conversation with{' '}
          <span className="text-slate-200">Cosmina</span>, the compliance officer who relies on this
          knowledge. Make the call Jacob would make.
        </p>
      </div>

      {/* Persona intro card */}
      <MotionCard className="relative flex flex-wrap items-center gap-4 overflow-hidden p-5">
        <div className="absolute -left-8 top-0 h-28 w-28 rounded-full bg-violet-400/10 blur-3xl" />
        <Avatar size={56} />
        <div className="relative min-w-[200px] flex-1">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-white">{COSMINA.name}</span>
            <Pill tone="slate">{COSMINA.role}</Pill>
          </div>
          <div className="mt-0.5 text-xs text-slate-400">{COSMINA.tagline}</div>
          <div className="mt-1.5 border-l-2 border-brand-500/40 pl-3 text-sm italic text-slate-300">
            {COSMINA.quote}
          </div>
        </div>
      </MotionCard>

      <div className="grid gap-4 sm:grid-cols-2">
        {SCENARIOS.map((s, i) => {
          const done = completedScenarios.includes(s.id)
          return (
            <MotionCard
              key={s.id}
              className="group relative flex flex-col overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-lg"
              delay={i * 0.05}
            >
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-brand-500/10 opacity-0 blur-3xl transition group-hover:opacity-100" />
              <div className="relative flex flex-wrap items-center gap-1.5">
                <Pill tone="slate">{s.topic}</Pill>
                <span className={`chip border ${DIFF_TONE[s.difficulty]}`}>{s.difficulty}</span>
                {done && <Pill tone="green">done</Pill>}
              </div>
              <h3 className="relative mt-3 text-lg font-bold text-white">{s.title}</h3>
              <p className="relative mt-1 flex-1 text-sm leading-relaxed text-slate-400">{s.blurb}</p>
              <div className="relative mt-4 flex items-center justify-between">
                <span className="chip border border-amber-400/30 bg-amber-400/10 font-semibold text-amber-200">
                  <Sparkles size={12} /> +{s.xp} XP
                </span>
                <button className="btn-primary !py-2" onClick={() => setActive(s)}>
                  <MessageCircle size={15} /> {done ? 'Replay' : 'Start call'}
                </button>
              </div>
            </MotionCard>
          )
        })}
      </div>
    </div>
  )
}

interface Bubble {
  id: number
  from: 'cosmina' | 'you'
  text: string
  why?: string
  sourceIds?: string[]
  correct?: boolean
}

function fireWin() {
  const colors = ['#e2001a', '#fbbf24', '#38bdf8', '#34d399']
  confetti({ particleCount: 120, spread: 78, origin: { y: 0.6 }, colors })
  setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0 }, colors }), 180)
  setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1 }, colors }), 180)
}

function ConversationRunner({ scenario, onExit }: { scenario: Scenario; onExit: () => void }) {
  const total = scenario.challenges.length
  const { completeScenario, awardBadge } = useProgress()

  const [log, setLog] = useState<Bubble[]>([])
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'awaiting' | 'reacted' | 'done'>('awaiting')
  const [correct, setCorrect] = useState(0)
  const idRef = useRef(0)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const startedRef = useRef(false)

  const nid = () => ++idRef.current
  const push = (b: Omit<Bubble, 'id'>) => setLog((l) => [...l, { ...b, id: nid() }])

  const askFor = (c: Challenge) => c.cosmina?.ask ?? c.question

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    if (scenario.intro) push({ from: 'cosmina', text: scenario.intro })
    push({ from: 'cosmina', text: askFor(scenario.challenges[0]) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [log])

  const challenge = scenario.challenges[idx]

  function pick(optId: string) {
    if (phase !== 'awaiting') return
    const opt = challenge.options.find((o) => o.id === optId)!
    push({ from: 'you', text: opt.label })
    const reaction = opt.correct ? challenge.cosmina?.reactCorrect : challenge.cosmina?.reactWrong
    setTimeout(() => {
      push({
        from: 'cosmina',
        text: reaction ?? (opt.correct ? 'Good call.' : "I'm not sure about that."),
        why: opt.explanation,
        sourceIds: challenge.sourceIds,
        correct: opt.correct,
      })
    }, 320)
    if (opt.correct) {
      setCorrect((c) => c + 1)
      confetti({ particleCount: 36, spread: 50, origin: { y: 0.7 }, scalar: 0.7 })
    }
    setPhase('reacted')
  }

  function next() {
    if (idx + 1 < total) {
      const ni = idx + 1
      setIdx(ni)
      setPhase('awaiting')
      push({ from: 'cosmina', text: askFor(scenario.challenges[ni]) })
    } else {
      if (scenario.outro) push({ from: 'cosmina', text: scenario.outro })
      setPhase('done')
      completeScenario(scenario.id, scenario.topic, scenario.xp)
      if (scenario.id === 'sc-coverage-esg' && correct >= 3) awardBadge('coverage-pro')
      if (scenario.topic === 'Regulatory change') awardBadge('noise-filter')
      fireWin()
    }
  }

  const progressPct = ((phase === 'done' ? total : idx) / total) * 100

  return (
    <div className="space-y-4">
      <button
        onClick={onExit}
        className="flex items-center gap-1 text-sm text-slate-400 transition hover:text-white"
      >
        <ChevronLeft size={16} /> All cases
      </button>

      {/* header */}
      <div className="glass-strong glass-hl flex items-center gap-3 rounded-2xl p-4">
        <Avatar size={46} live={phase !== 'done'} />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">{COSMINA.name}</span>
            <span
              className={`chip border text-[11px] ${
                phase === 'done'
                  ? 'border-slate-500/30 bg-white/5 text-slate-400'
                  : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
              }`}
            >
              {phase !== 'done' && (
                <span className="mr-0.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              )}
              {phase === 'done' ? 'call ended' : 'on a call'}
            </span>
          </div>
          <div className="text-xs text-slate-400">{scenario.title}</div>
        </div>
        <div className="text-right">
          <div className="text-xs tabular-nums text-slate-500">
            {Math.min(idx + 1, total)} / {total}
          </div>
          <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-brand-500"
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>
      </div>

      {/* chat */}
      <div className="glass-strong glass-hl max-h-[52vh] space-y-3 overflow-y-auto rounded-2xl p-4">
        <AnimatePresence initial={false}>
          {log.map((b) => (
            <BubbleRow key={b.id} bubble={b} />
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* controls */}
      <div className="min-h-[64px]">
        {phase === 'awaiting' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Your move
            </div>
            <div className="flex flex-wrap gap-2">
              {challenge.options.map((o) => (
                <button
                  key={o.id}
                  onClick={() => pick(o.id)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 transition-all duration-150 hover:-translate-y-px hover:border-sky-400/50 hover:bg-white/10 hover:shadow-glow-sky"
                >
                  {o.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {phase === 'reacted' && (
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="btn-primary"
            onClick={next}
          >
            {idx + 1 < total ? 'Continue' : 'Wrap up the call'} <ArrowRight size={15} />
          </motion.button>
        )}

        {phase === 'done' && (
          <Summary scenario={scenario} correct={correct} total={total} onExit={onExit} />
        )}
      </div>
    </div>
  )
}

function BubbleRow({ bubble }: { bubble: Bubble }) {
  const mine = bubble.from === 'you'
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}
    >
      {!mine && <Avatar size={30} />}
      <div className={`max-w-[78%] ${mine ? 'items-end' : ''}`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            mine
              ? 'rounded-br-md bg-brand-500/20 text-white ring-1 ring-brand-500/30'
              : bubble.correct === true
                ? 'rounded-bl-md bg-emerald-400/10 text-slate-100 ring-1 ring-emerald-400/25'
                : bubble.correct === false
                  ? 'rounded-bl-md bg-rose-400/10 text-slate-100 ring-1 ring-rose-400/25'
                  : 'rounded-bl-md bg-white/[0.06] text-slate-100 ring-1 ring-white/10'
          }`}
        >
          {bubble.correct === true && (
            <Check size={14} className="mr-1 inline -translate-y-px text-emerald-300" />
          )}
          {bubble.correct === false && (
            <X size={14} className="mr-1 inline -translate-y-px text-rose-300" />
          )}
          {bubble.text}
        </div>

        {bubble.why && (
          <div className="mt-1.5 flex items-start gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs leading-relaxed text-slate-400">
            <Lightbulb size={13} className="mt-0.5 shrink-0 text-amber-300" />
            <span>{bubble.why}</span>
          </div>
        )}
        {bubble.sourceIds && bubble.sourceIds.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {bubble.sourceIds.map((id) => (
              <SourceChip key={id} chunkId={id} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}

function Avatar({ size = 36, live = false }: { size?: number; live?: boolean }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-400/30 to-brand-500/30 ring-1 ring-white/15 ${
        live ? 'animate-pulse-ring' : ''
      }`}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      <span>{COSMINA.avatar}</span>
    </div>
  )
}

function Summary({
  scenario,
  correct,
  total,
  onExit,
}: {
  scenario: Scenario
  correct: number
  total: number
  onExit: () => void
}) {
  const pct = Math.round((correct / total) * 100)
  const stars = pct === 100 ? 3 : pct >= 66 ? 2 : pct >= 33 ? 1 : 0
  const flawless = pct === 100

  const R = 34
  const C = 2 * Math.PI * R

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 22 }}
      className="glass-strong glass-hl relative overflow-hidden rounded-2xl p-6 text-center shadow-card-lg"
    >
      <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 -top-6 h-40 w-40 rounded-full bg-brand-500/15 blur-3xl" />

      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}
        className="relative mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-amber-400 to-brand-500 shadow-glow-amber"
      >
        <div className="animate-float">
          <Trophy className="text-white drop-shadow" size={36} />
        </div>
      </motion.div>

      <div className="mt-3 flex items-center justify-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            initial={{ scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.3 + i * 0.12 }}
          >
            <Star
              size={22}
              className={i < stars ? 'fill-amber-300 text-amber-300' : 'fill-white/5 text-white/15'}
            />
          </motion.span>
        ))}
      </div>

      <div className="mt-3 text-xl font-extrabold text-white">
        {flawless ? 'Flawless call 🎉' : 'Call handled 🎉'}
      </div>
      <div className="text-sm text-slate-400">{scenario.title}</div>

      <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-3">
        <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="relative grid h-[88px] w-[88px] place-items-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 88 88">
              <circle cx="44" cy="44" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
              <motion.circle
                cx="44"
                cy="44"
                r={R}
                fill="none"
                stroke="url(#accGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={C}
                initial={{ strokeDashoffset: C }}
                animate={{ strokeDashoffset: C - (C * pct) / 100 }}
                transition={{ duration: 1, delay: 0.35, ease: 'easeOut' }}
              />
              <defs>
                <linearGradient id="accGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>
            </svg>
            <div className="flex flex-col items-center">
              <span className="text-lg font-extrabold tabular-nums text-white">{pct}%</span>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500">
            <Target size={11} /> Accuracy
          </div>
        </div>

        <StatTile icon={<Check size={16} className="text-emerald-300" />} value={`${correct}/${total}`} label="Correct" />
        <StatTile icon={<Zap size={16} className="text-amber-300" />} value={`+${scenario.xp}`} label="XP earned" />
      </div>

      {flawless ? (
        <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-emerald-300">
          <Check size={13} /> Exactly how Jacob would have handled it.
        </div>
      ) : (
        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
          <RotateCcw size={13} className="text-slate-500" /> Replay to nail the calls you missed — Cosmina
          remembers.
        </div>
      )}

      <button className="btn-primary mx-auto mt-5" onClick={onExit}>
        <Sparkles size={15} /> More cases
      </button>
    </motion.div>
  )
}

function StatTile({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5">{icon}</span>
      <div className="mt-2 text-lg font-extrabold tabular-nums text-white">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  )
}
