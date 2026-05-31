import { useRef, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { MessageSquareText, Network, Minus, Sparkles, GripHorizontal } from 'lucide-react'
import { useNav } from '../store/nav'
import { AskPanel } from './AskPanel'
import { KnowledgePanel } from './KnowledgePanel'

export function Overlay() {
  const { view, setView } = useNav()
  const [min, setMin] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const drag = useDragControls()

  const tab: 'ask' | 'knowledge' = view === 'sources' ? 'knowledge' : 'ask'

  return (
    <div ref={rootRef} className="relative h-screen w-screen overflow-hidden">
      <WorkBackdrop />

      {/* minimized pill */}
      <AnimatePresence>
        {min && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => setMin(false)}
            className="absolute right-4 top-4 z-50 flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/90 px-4 py-2.5 text-sm font-semibold text-white shadow-card-lg backdrop-blur-xl"
          >
            <span className="grid h-5 w-5 place-items-center rounded bg-brand-500 text-[10px] font-extrabold">
              R
            </span>
            Relay <Sparkles size={14} className="text-brand-400" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* floating overlay panel */}
      <AnimatePresence>
        {!min && (
          <motion.div
            drag
            dragListener={false}
            dragControls={drag}
            dragConstraints={rootRef}
            dragMomentum={false}
            dragElastic={0.04}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="absolute left-3 right-3 top-3 z-50 flex max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-950/80 shadow-card-lg backdrop-blur-2xl md:left-auto md:right-6 md:top-6 md:max-h-[88vh] md:w-[420px]"
          >
            {/* header / drag handle */}
            <div
              onPointerDown={(e) => drag.start(e)}
              className="flex cursor-grab items-center gap-2 border-b border-white/10 px-3 py-2.5 active:cursor-grabbing"
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-500 text-xs font-extrabold text-white">
                R
              </span>
              <span className="text-sm font-bold text-white">Relay</span>
              <GripHorizontal size={14} className="text-slate-600" />

              <div className="ml-auto flex items-center gap-1">
                {/* 2-tab segmented control */}
                <div className="flex rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
                  <TabBtn active={tab === 'ask'} onClick={() => setView('assist')} icon={MessageSquareText}>
                    Ask
                  </TabBtn>
                  <TabBtn active={tab === 'knowledge'} onClick={() => setView('sources')} icon={Network}>
                    Knowledge
                  </TabBtn>
                </div>
                <button
                  onClick={() => setMin(true)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                  title="Minimize"
                >
                  <Minus size={15} />
                </button>
              </div>
            </div>

            {/* content */}
            <div className="min-h-0 flex-1">
              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="h-full"
                >
                  {tab === 'ask' ? <AskPanel /> : <KnowledgePanel />}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function TabBtn({
  active,
  onClick,
  icon: Icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: typeof MessageSquareText
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
        active ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'
      }`}
    >
      <Icon size={13} /> {children}
    </button>
  )
}

// Faded "real work" behind the overlay — sells the always-on companion idea.
function WorkBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      <div className="absolute inset-0 bg-grid opacity-40" />
      {/* menubar */}
      <div className="absolute inset-x-0 top-0 hidden items-center gap-4 border-b border-white/[0.04] px-4 py-2 text-[11px] text-slate-600 md:flex">
        <span className="font-semibold text-slate-500">Workspace</span>
        <span>Mail</span>
        <span>Excel</span>
        <span>Teams</span>
        <span className="ml-auto tabular-nums">09:41</span>
      </div>
      {/* faint app windows */}
      <div className="absolute left-10 top-20 hidden h-64 w-96 rounded-xl border border-white/[0.05] bg-white/[0.015] md:block">
        <div className="border-b border-white/[0.05] px-3 py-2 text-[11px] text-slate-600">Inbox — Mail</div>
        <div className="space-y-2 p-3">
          {[80, 60, 70, 50].map((w, i) => (
            <div key={i} className="h-3 rounded bg-white/[0.04]" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <div className="absolute bottom-16 left-24 hidden h-56 w-[28rem] rounded-xl border border-white/[0.05] bg-white/[0.015] md:block">
        <div className="border-b border-white/[0.05] px-3 py-2 text-[11px] text-slate-600">Reference data — Excel</div>
        <div className="grid grid-cols-6 gap-px bg-white/[0.04] p-px">
          {Array.from({ length: 36 }).map((_, i) => (
            <div key={i} className="h-6 bg-ink-950/60" />
          ))}
        </div>
      </div>
    </div>
  )
}
