import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  ShieldCheck,
  BadgeCheck,
  AlertCircle,
  ExternalLink,
  MapPin,
  Quote,
  X,
  Mail,
  MessagesSquare,
  FolderKanban,
  SquareKanban,
  BookText,
  Database,
  Network,
} from 'lucide-react'
import type { SystemId } from '../types'
import { chunkById } from '../data/chunks'
import { docById, systemById } from '../data/sources'
import { useNav } from '../store/nav'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass-strong glass-hl rounded-2xl shadow-card ${className}`}>{children}</div>
  )
}

export function SectionTitle({ kicker, title }: { kicker?: string; title: string }) {
  return (
    <div className="mb-4">
      {kicker && <div className="kicker text-brand-300">{kicker}</div>}
      <h2 className="text-xl font-bold text-white">{title}</h2>
    </div>
  )
}

const SYSTEM_ICON: Record<SystemId, typeof Mail> = {
  outlook: Mail,
  teams: MessagesSquare,
  sharepoint: FolderKanban,
  jira: SquareKanban,
  confluence: BookText,
  internal: Database,
}

export function SystemIcon({ id, size = 14 }: { id: SystemId; size?: number }) {
  const Icon = SYSTEM_ICON[id]
  return <Icon size={size} />
}

export function SystemBadge({ id, className = '' }: { id: SystemId; className?: string }) {
  const sys = systemById(id)
  return (
    <span
      className={`chip border font-semibold ${className}`}
      style={{ color: sys.color, borderColor: `${sys.color}55`, background: `${sys.color}18` }}
    >
      <SystemIcon id={id} size={12} /> {sys.short}
    </span>
  )
}

export function VerifiedBadge({ verified, when }: { verified: boolean; when: string }) {
  return verified ? (
    <span className="chip border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
      <BadgeCheck size={12} /> Verified · {when}
    </span>
  ) : (
    <span className="chip border border-amber-400/30 bg-amber-400/10 text-amber-300">
      <AlertCircle size={12} /> Unverified
    </span>
  )
}

export function SourceChip({ chunkId }: { chunkId: string }) {
  const [open, setOpen] = useState(false)
  const { goToDoc } = useNav()
  const chunk = chunkById(chunkId)
  if (!chunk) return null
  const doc = chunk.source.docId ? docById(chunk.source.docId) : undefined

  return (
    <span className="relative inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition-colors hover:border-brand-500/40 hover:text-white"
        title="Where does this come from? Click to verify."
      >
        {doc ? <SystemIcon id={doc.system} size={11} /> : <Quote size={11} />}
        <span className="max-w-[110px] truncate">{doc ? systemById(doc.system).short : 'Source'}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="glass-hl absolute left-0 z-50 mt-2 w-80 rounded-2xl border border-white/15 bg-ink-950/95 p-4 shadow-card-lg backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {doc && <SystemBadge id={doc.system} />}
                <span className="chip border border-white/10 bg-white/5 text-slate-400">
                  {chunk.sensitivity}
                </span>
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-500 transition hover:text-white">
                <X size={15} />
              </button>
            </div>

            <div className="mt-2 text-sm font-bold text-white">{doc ? doc.title : chunk.source.label}</div>

            {doc && (
              <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Where to find it
                </div>
                <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-300">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-brand-400" /> {doc.location}
                </div>
              </div>
            )}

            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Quote size={11} /> Evidence
              </div>
              <p className="text-xs leading-relaxed text-slate-300">“{chunk.text}”</p>
              {chunk.source.locator && (
                <div className="mt-1.5 text-[11px] text-slate-500">— {chunk.source.locator}</div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between">
              {doc ? (
                <VerifiedBadge verified={doc.verified} when={doc.lastVerified} />
              ) : (
                <span className="text-[11px] text-slate-500">no linked document</span>
              )}
              {doc && (
                <a
                  href={doc.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.preventDefault()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-300 transition hover:text-brand-100"
                  title={doc.link}
                >
                  Open in {systemById(doc.system).short} <ExternalLink size={12} />
                </a>
              )}
            </div>
            {doc && <div className="mt-2 text-[11px] text-slate-500">Owner: {doc.owner}</div>}

            {doc && (
              <button
                onClick={() => {
                  setOpen(false)
                  goToDoc(doc.id)
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-xs font-semibold text-brand-100 transition hover:border-brand-500/50 hover:bg-brand-500/15"
              >
                <Network size={13} /> View in Knowledge graph
              </button>
            )}
          </motion.div>
        </>
      )}
    </span>
  )
}

export function ConfidenceBadge({ level }: { level?: 'high' | 'medium' | 'low' }) {
  if (!level) return null
  const map = {
    high: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    low: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  } as const
  return (
    <span className={`chip border ${map[level]}`}>
      <ShieldCheck size={12} /> {level} confidence
    </span>
  )
}

export function Pill({
  children,
  tone = 'slate',
}: {
  children: ReactNode
  tone?: 'slate' | 'red' | 'green'
}) {
  const map = {
    slate: 'bg-white/[0.06] text-slate-300 border-white/10',
    red: 'bg-brand-500/15 text-brand-100 border-brand-500/30',
    green: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  } as const
  return <span className={`chip border ${map[tone]}`}>{children}</span>
}

export function MotionCard({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.21, 0.8, 0.35, 1] }}
      className={`glass-strong glass-hl rounded-2xl shadow-card ${className}`}
    >
      {children}
    </motion.div>
  )
}
