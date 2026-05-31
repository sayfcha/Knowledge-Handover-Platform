import { motion } from 'framer-motion'
import { MessageSquareText, Gamepad2, Trophy, Target, BookOpen, ArrowRight, Zap, Sparkles } from 'lucide-react'
import { useProgress, levelFromXp } from '../store/progress'
import { MotionCard, Pill } from './common'
import { SCENARIOS, BADGES } from '../data/scenarios'
import { PLAYBOOKS } from '../data/playbooks'
import type { View } from './Sidebar'

const TOPICS = Array.from(new Set(PLAYBOOKS.map((p) => p.topic)))

export function Dashboard({ setView }: { setView: (v: View) => void }) {
  const { xp, badges, competency, resolutions, completedScenarios } = useProgress()
  const { level, pct, into, span } = levelFromXp(xp)

  return (
    <div className="space-y-6">
      {/* Hero */}
      <MotionCard className="overflow-hidden">
        <div className="relative p-7">
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -right-10 bottom-0 h-40 w-40 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-[260px] flex-1">
              <Pill tone="red">
                <Target size={12} /> Onboarding · Reference Data
              </Pill>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-white">
                Jacob is retiring.{' '}
                <span className="text-gradient">Relay keeps his knowledge.</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm text-slate-400">
                Ask his captured reasoning when a client query lands — or train to build the reflex.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button className="btn-primary" onClick={() => setView('assist')}>
                  <MessageSquareText size={16} /> Ask Jacob
                </button>
                <button className="btn-ghost" onClick={() => setView('train')}>
                  <Gamepad2 size={16} /> Train on a case
                </button>
              </div>
            </div>

            <LevelRing level={level} pct={pct} into={into} span={span} />
          </div>
        </div>
      </MotionCard>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Stat label="Level" value={String(level)} icon={<Trophy size={16} />} tint="amber" delay={0.02} />
        <Stat label="XP" value={String(xp)} icon={<Zap size={16} />} tint="red" delay={0.06} />
        <Stat label="Cases done" value={`${completedScenarios.length}/${SCENARIOS.length}`} icon={<BookOpen size={16} />} tint="emerald" delay={0.1} />
      </div>

      {/* Competency map */}
      <MotionCard className="p-6" delay={0.05}>
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-sky-400/15 text-sky-300">
              <Target size={15} />
            </span>
            <h3 className="text-base font-bold text-white">Competency map</h3>
          </div>
          <span className="text-xs text-slate-500">per knowledge area</span>
        </div>
        <div className="space-y-5">
          {TOPICS.map((topic, i) => {
            const val = competency[topic] ?? 0
            return (
              <div key={topic}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200">{topic}</span>
                  <span className="tabular-nums text-slate-500">{val}%</span>
                </div>
                <div className="sheen-overlay relative h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-sky-500 to-brand-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${val}%` }}
                    transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: 'easeOut' }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </MotionCard>

      {/* Badges */}
      <MotionCard className="p-6" delay={0.08}>
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-400/15 text-amber-300">
            <Sparkles size={15} />
          </span>
          <h3 className="text-base font-bold text-white">Badges</h3>
          <span className="ml-auto text-xs text-slate-500">
            {badges.length}/{BADGES.length} earned
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BADGES.map((b) => {
            const earned = badges.includes(b.id)
            return (
              <div
                key={b.id}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-center transition-all duration-300 ${
                  earned
                    ? 'border-amber-400/40 bg-gradient-to-b from-amber-400/15 to-brand-500/10 shadow-glow-amber'
                    : 'border-white/10 bg-white/[0.02]'
                }`}
                title={b.description}
              >
                {earned && (
                  <div className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-amber-300/20 blur-xl" />
                )}
                <div className={`text-3xl transition ${earned ? 'animate-pop-in drop-shadow' : 'opacity-40 grayscale'}`}>
                  {b.emoji}
                </div>
                <div className={`mt-1.5 text-xs font-semibold ${earned ? 'text-white' : 'text-slate-500'}`}>
                  {b.label}
                </div>
                {!earned && <div className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-600">locked</div>}
              </div>
            )
          })}
        </div>
      </MotionCard>

      {/* Suggested next */}
      <MotionCard className="p-6" delay={0.1}>
        <h3 className="mb-4 text-base font-bold text-white">Continue learning</h3>
        <div className="space-y-2.5">
          {SCENARIOS.map((s) => {
            const done = completedScenarios.includes(s.id)
            return (
              <button
                key={s.id}
                onClick={() => setView('train')}
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left transition-all duration-200 hover:border-brand-500/40 hover:bg-white/[0.06]"
              >
                <span className={`h-9 w-1 shrink-0 rounded-full ${done ? 'bg-emerald-400/70' : 'bg-brand-500/60'}`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{s.title}</span>
                    {done && <Pill tone="green">done</Pill>}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {s.topic} · {s.difficulty} · <span className="text-amber-300">+{s.xp} XP</span>
                  </div>
                </div>
                <ArrowRight
                  size={16}
                  className="shrink-0 text-slate-600 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand-400"
                />
              </button>
            )
          })}
        </div>
      </MotionCard>
    </div>
  )
}

function LevelRing({ level, pct, into, span }: { level: number; pct: number; into: number; span: number }) {
  const R = 52
  const C = 2 * Math.PI * R
  return (
    <div className="relative grid h-36 w-36 shrink-0 place-items-center">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
        <motion.circle
          cx="64"
          cy="64"
          r={R}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C - (C * pct) / 100 }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#e2001a" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex flex-col items-center">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Level</span>
        <span className="text-4xl font-extrabold leading-none text-white">{level}</span>
        <span className="mt-1 text-[11px] tabular-nums text-slate-500">{into}/{span} XP</span>
      </div>
    </div>
  )
}

const TINTS = {
  amber: 'bg-amber-400/15 text-amber-300',
  red: 'bg-brand-500/15 text-brand-300',
  sky: 'bg-sky-400/15 text-sky-300',
  emerald: 'bg-emerald-400/15 text-emerald-300',
} as const

function Stat({
  label,
  value,
  icon,
  tint,
  delay,
}: {
  label: string
  value: string
  icon: React.ReactNode
  tint: keyof typeof TINTS
  delay: number
}) {
  return (
    <MotionCard className="p-4" delay={delay}>
      <div className="flex items-center gap-2">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${TINTS[tint]}`}>{icon}</span>
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums text-white">{value}</div>
    </MotionCard>
  )
}
