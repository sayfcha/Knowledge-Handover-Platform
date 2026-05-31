import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Radar,
  ScanSearch,
  ClipboardList,
  Rocket,
  Activity,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react'
import { COSMINA } from '../data/persona'
import { Pill, MotionCard } from './common'
import { useNav, type View } from '../store/nav'

interface Stage {
  id: string
  label: string
  icon: LucideIcon
  goal: string
  tasks: string[]
  pains: string[]
  relay: string
  cta: { label: string; to: View }
}

// Cosmina's journey — straight from the SIX "Compliance Officer Journey" slide,
// with one line on how Relay collapses each pain point.
const STAGES: Stage[] = [
  {
    id: 'discover',
    label: 'Discover',
    icon: Radar,
    goal: 'Spot relevant regulatory changes early.',
    tasks: ['Track regulators & alerts', 'Filter relevant updates', 'Share key alerts'],
    pains: ['High volume of regulatory noise', 'Hard to judge relevance fast'],
    relay: 'Ask Jacob which delivered attributes a new rule touches — cut the noise in seconds.',
    cta: { label: 'Ask Jacob', to: 'assist' },
  },
  {
    id: 'investigate',
    label: 'Investigate',
    icon: ScanSearch,
    goal: 'Understand the risk & exposure.',
    tasks: ['Risk & gap analysis', 'Identify impacted processes', 'Advise management'],
    pains: ['Unclear impact across systems', 'Data gaps for assessment'],
    relay: 'Relay maps the change to the exact reference-data attributes and the docs that define them.',
    cta: { label: 'See the sources', to: 'sources' },
  },
  {
    id: 'prepare',
    label: 'Prepare',
    icon: ClipboardList,
    goal: 'Land a clear, prioritised plan.',
    tasks: ['Define actions & controls', 'Prioritise by risk', 'Align Legal / IT / Ops'],
    pains: ['Conflicting priorities', 'Dependency on stakeholders'],
    relay: "Run Jacob's playbook for a defensible, cited approach you can take to stakeholders.",
    cta: { label: 'Ask Jacob', to: 'assist' },
  },
  {
    id: 'implement',
    label: 'Implement',
    icon: Rocket,
    goal: 'Roll out controls that stick.',
    tasks: ['Update policies', 'Implement controls', 'Train staff', 'Test & document'],
    pains: ['Complex coordination', 'Low user adoption'],
    relay: 'Onboard the team with Train — real cases, instant feedback, audit-ready rationale.',
    cta: { label: 'Open Train', to: 'train' },
  },
  {
    id: 'monitor',
    label: 'Monitor',
    icon: Activity,
    goal: 'Keep adherence transparent.',
    tasks: ['Monitor effectiveness', 'Review adherence', 'Report to management'],
    pains: ['Detecting breaches early', 'Keeping up with change'],
    relay: 'Every answer is logged with its sources — your audit trail builds itself.',
    cta: { label: 'See the sources', to: 'sources' },
  },
]

export function Journey() {
  const { setView } = useNav()
  const [active, setActive] = useState(0)
  const stage = STAGES[active]

  return (
    <div className="space-y-6">
      {/* header */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400/30 to-ink-700/40 text-2xl ring-1 ring-white/15">
          {COSMINA.avatar}
        </div>
        <div>
          <div className="kicker text-brand-300">My Journey</div>
          <h1 className="text-2xl font-extrabold text-white">A day as {COSMINA.name}</h1>
          <p className="mt-0.5 max-w-xl text-sm text-slate-400">
            Five stages, every day. Relay rides along at each one — tap a stage to see where it helps.
          </p>
        </div>
      </div>

      {/* stepper */}
      <div className="relative flex items-center justify-between">
        <div className="absolute left-5 right-5 top-5 h-px bg-white/10" />
        <motion.div
          className="absolute left-5 top-5 h-px bg-brand-500"
          animate={{ width: `calc(${(active / (STAGES.length - 1)) * 100}% - ${active === 0 ? 0 : 20}px)` }}
          transition={{ type: 'spring', stiffness: 200, damping: 30 }}
        />
        {STAGES.map((s, i) => {
          const Icon = s.icon
          const done = i < active
          const on = i === active
          return (
            <button
              key={s.id}
              onClick={() => setActive(i)}
              className="relative z-10 flex flex-col items-center gap-2"
            >
              <span
                className={`grid h-11 w-11 place-items-center rounded-full border transition ${
                  on
                    ? 'border-brand-500 bg-brand-500 text-white shadow-glow'
                    : done
                      ? 'border-brand-500/40 bg-brand-500/15 text-brand-200'
                      : 'border-white/15 bg-ink-900 text-slate-400 hover:border-white/30'
                }`}
              >
                <Icon size={18} />
              </span>
              <span
                className={`text-xs font-semibold ${on ? 'text-white' : 'text-slate-500'}`}
              >
                {s.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* stage detail */}
      <AnimatePresence mode="wait">
        <motion.div
          key={stage.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="grid gap-4 md:grid-cols-2"
        >
          {/* left: the work */}
          <MotionCard className="p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/15 text-brand-300">
                <stage.icon size={16} />
              </span>
              <h3 className="text-lg font-bold text-white">{stage.label}</h3>
            </div>
            <p className="mt-2 text-sm font-medium text-slate-200">{stage.goal}</p>

            <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              What she does
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stage.tasks.map((t) => (
                <Pill key={t} tone="slate">
                  {t}
                </Pill>
              ))}
            </div>

            <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Where it hurts
            </div>
            <ul className="mt-2 space-y-1.5">
              {stage.pains.map((p) => (
                <li key={p} className="flex items-start gap-2 text-sm text-slate-400">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-400/80" />
                  {p}
                </li>
              ))}
            </ul>
          </MotionCard>

          {/* right: how Relay helps */}
          <MotionCard className="flex flex-col p-5" delay={0.05}>
            <div className="kicker flex items-center gap-1.5 text-brand-300">
              <Sparkles size={13} /> Relay here
            </div>
            <p className="mt-3 flex-1 text-[15px] leading-relaxed text-white">{stage.relay}</p>
            <button className="btn-primary mt-4 self-start" onClick={() => setView(stage.cta.to)}>
              {stage.cta.label} <ArrowRight size={15} />
            </button>
          </MotionCard>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
