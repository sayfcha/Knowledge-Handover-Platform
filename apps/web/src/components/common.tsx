import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import {
  ShieldCheck,
  BadgeCheck,
  AlertCircle,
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

// Collapse a list of chunk ids to one per distinct source (by linked doc, else by
// system) so we don't render three identical "Internal" chips for the same catalog.
export function dedupeSourceIds(ids: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of ids) {
    const chunk = chunkById(id)
    if (!chunk) continue
    const doc = chunk.source.docId ? docById(chunk.source.docId) : undefined
    const key = doc ? `doc:${doc.id}` : `sys:${chunk.source.label}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(id)
  }
  return out
}

/** Render a deduped row of source chips from a list of chunk ids. */
export function SourceChips({ ids }: { ids: string[] }) {
  const unique = dedupeSourceIds(ids)
  if (unique.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {unique.map((id) => (
        <SourceChip key={id} chunkId={id} />
      ))}
    </div>
  )
}

export function SourceChip({ chunkId }: { chunkId: string }) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  // Fixed (viewport) coords so the popover escapes the panel's overflow:auto clipping.
  // top/left are absolute viewport coords; maxHeight caps it to the available space so
  // it's always fully visible (and scrolls internally if the content is taller).
  const [pos, setPos] = useState<{ left: number; top: number; maxHeight: number }>({
    left: 0,
    top: 0,
    maxHeight: 400,
  })
  const { goToDoc } = useNav()
  const chunk = chunkById(chunkId)
  if (!chunk) return null
  const doc = chunk.source.docId ? docById(chunk.source.docId) : undefined

  const W = 320 // popover width (w-80)
  function place() {
    const r = btnRef.current?.getBoundingClientRect()
    if (!r) return
    const margin = 8
    const vw = window.innerWidth
    const vh = window.innerHeight
    // Space available below vs above the chip.
    const below = vh - r.bottom - margin
    const above = r.top - margin
    // Open downward unless there's clearly more room above (small overlay windows).
    const openUp = below < 220 && above > below
    const maxHeight = Math.max(160, Math.min(560, openUp ? above : below))
    const top = openUp ? Math.max(margin, r.top - margin - maxHeight) : r.bottom + margin
    const left = Math.max(margin, Math.min(r.left, vw - W - margin))
    setPos({ left, top, maxHeight })
  }

  function toggle() {
    if (!open) place()
    setOpen((o) => !o)
  }

  // Reposition while open if the panel scrolls or the window resizes.
  useLayoutEffect(() => {
    if (!open) return
    place()
    const onScroll = () => place()
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <span className="inline-block">
      <button
        ref={btnRef}
        onClick={toggle}
        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition-colors hover:border-brand-500/40 hover:text-white"
        title="Where does this come from? Click to verify."
      >
        {doc ? <SystemIcon id={doc.system} size={11} /> : <Quote size={11} />}
        <span className="max-w-[110px] truncate">{doc ? systemById(doc.system).short : 'Source'}</span>
      </button>

      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              style={{
                position: 'fixed',
                left: pos.left,
                top: pos.top,
                width: W,
                maxHeight: pos.maxHeight,
              }}
              className="glass-hl z-[101] overflow-y-auto rounded-2xl border border-white/15 bg-ink-950/95 p-4 shadow-card-lg backdrop-blur-xl"
            >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {doc && <SystemBadge id={doc.system} />}
              </div>
              <button onClick={() => setOpen(false)} className="text-slate-500 transition hover:text-white">
                <X size={16} />
              </button>
            </div>

            {doc && (
              <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Where to find it
                </div>
                <div className="mt-1 flex items-start gap-1.5 text-sm text-slate-200">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-brand-400" /> {doc.location}
                </div>
              </div>
            )}

            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Quote size={12} /> Evidence
              </div>
              <p className="text-sm leading-relaxed text-slate-200">“{chunk.text}”</p>
              {chunk.source.locator && (
                <div className="mt-1.5 text-xs text-slate-500">— {chunk.source.locator}</div>
              )}
            </div>

            {doc && (
              <div className="mt-3">
                <VerifiedBadge verified={doc.verified} when={doc.lastVerified} />
              </div>
            )}

            {doc && (
              <button
                onClick={() => {
                  setOpen(false)
                  goToDoc(doc.id)
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-sm font-semibold text-brand-100 transition hover:border-brand-500/50 hover:bg-brand-500/15"
              >
                <Network size={14} /> View in Knowledge graph
              </button>
            )}
            </motion.div>
          </>,
          document.body,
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
