import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  MessageSquareText,
  Gamepad2,
  Network,
  Compass,
  Zap,
  ChevronRight,
} from 'lucide-react'
import { useProgress, levelFromXp } from '../store/progress'
import type { View } from '../store/nav'

export type { View }

const NAV: { id: View; label: string; icon: typeof LayoutDashboard; hint: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, hint: 'Your progress' },
  { id: 'assist', label: 'Ask Jacob', icon: MessageSquareText, hint: 'Run a query' },
  { id: 'journey', label: 'My Journey', icon: Compass, hint: "Cosmina's day" },
  { id: 'train', label: 'Train', icon: Gamepad2, hint: 'Practice cases' },
  { id: 'sources', label: 'Knowledge', icon: Network, hint: 'Where it lives' },
]

export function Sidebar({ view, setView }: { view: View; setView: (v: View) => void }) {
  const { xp, badges } = useProgress()
  const { level, pct, nextAt } = levelFromXp(xp)

  return (
    <aside className="relative flex w-64 shrink-0 flex-col gap-7 overflow-hidden border-r border-white/10 bg-ink-950/50 p-5 backdrop-blur-xl">
      <div className="pointer-events-none absolute -left-16 top-24 h-48 w-48 rounded-full bg-brand-500/15 blur-3xl" />

      <div className="relative flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 font-extrabold text-white shadow-glow">
          R
        </div>
        <div>
          <div className="text-base font-extrabold leading-none text-white">Relay</div>
          <div className="text-[11px] text-slate-400">Knowledge Handover</div>
        </div>
      </div>

      <nav className="relative flex flex-col gap-1">
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = view === id
          return (
            <button
              key={id}
              onClick={() => setView(id)}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active ? 'text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-xl bg-brand-500/15 ring-1 ring-brand-500/40"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              {active && (
                <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-500" />
              )}
              <Icon
                size={18}
                className={`relative z-10 ${active ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}`}
              />
              <span className="relative z-10 flex-1 text-left">{label}</span>
              <ChevronRight
                size={14}
                className={`relative z-10 transition ${active ? 'text-brand-400/70' : 'text-transparent group-hover:text-slate-600'}`}
              />
            </button>
          )
        })}
      </nav>

      <div className="relative mt-auto">
        <div className="glass-strong glass-hl rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-amber-400/15 text-amber-300">
                <Zap size={13} />
              </span>
              Level {level}
            </div>
            <div className="text-xs font-semibold tabular-nums text-slate-300">{xp} XP</div>
          </div>
          <div className="sheen-overlay mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-brand-500"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
            <span>{Math.max(nextAt - xp, 0)} XP to next</span>
            <span className="tabular-nums">
              {badges.length} badge{badges.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        <p className="mt-3 px-1 text-[11px] leading-relaxed text-slate-500">
          Learning from <span className="font-medium text-slate-300">Jacob Gertel</span> · Legal &amp;
          Compliance Reference Data
        </p>
      </div>
    </aside>
  )
}
