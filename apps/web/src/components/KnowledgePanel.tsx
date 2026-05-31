import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { MapPin, ExternalLink, ChevronLeft } from 'lucide-react'
import { SYSTEMS, DOCS, docsBySystem, systemById, docById } from '../data/sources'
import type { SystemId } from '../types'
import { SystemBadge, SystemIcon, VerifiedBadge, Pill } from './common'
import { useNav } from '../store/nav'

interface Pt {
  x: number
  y: number
}

export function KnowledgePanel() {
  const [selSystem, setSelSystem] = useState<SystemId | null>(null)
  const [selDoc, setSelDoc] = useState<string | null>(null)
  const [pulse, setPulse] = useState<string | null>(null)
  const { focusDocId, clearFocus } = useNav()
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!focusDocId) return
    const d = docById(focusDocId)
    if (d) {
      setSelSystem(d.system)
      setSelDoc(d.id)
      setPulse(d.id)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setPulse(null), 2200)
    }
    clearFocus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDocId])

  const layout = useMemo(() => {
    const hub: Pt = { x: 50, y: 50 }
    const sysPos: Record<string, Pt> = {}
    const docPos: Record<string, Pt> = {}
    const n = SYSTEMS.length
    SYSTEMS.forEach((s, i) => {
      const a = (-90 + (360 / n) * i) * (Math.PI / 180)
      sysPos[s.id] = { x: 50 + 33 * Math.cos(a), y: 50 + 31 * Math.sin(a) }
      const docs = docsBySystem(s.id)
      docs.forEach((d, j) => {
        const step = Math.min(0.24, 0.58 / Math.max(docs.length - 1, 1))
        const da = a + (j - (docs.length - 1) / 2) * step
        const rx = 47 + (j % 2) * 5
        const ry = 45 + (j % 2) * 5
        docPos[d.id] = { x: 50 + rx * Math.cos(da), y: 50 + ry * Math.sin(da) }
      })
    })
    return { hub, sysPos, docPos }
  }, [])

  const dim = (id: SystemId) => selSystem !== null && selSystem !== id
  const focus = selSystem ? layout.sysPos[selSystem] : { x: 50, y: 50 }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {/* compact graph */}
        <div className="relative h-[40vh] max-h-[320px] min-h-[220px] w-full overflow-hidden rounded-xl border border-white/10 bg-ink-950/40">
          <div
            className="absolute inset-0 transition-transform duration-500 ease-out"
            style={{
              transformOrigin: `${focus.x}% ${focus.y}%`,
              transform: selSystem ? 'scale(1.35)' : 'scale(1)',
            }}
          >
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {SYSTEMS.map((s) => {
                const p = layout.sysPos[s.id]
                return (
                  <g key={s.id} opacity={dim(s.id) ? 0.12 : 1}>
                    <line
                      x1={layout.hub.x}
                      y1={layout.hub.y}
                      x2={p.x}
                      y2={p.y}
                      stroke={s.color}
                      strokeWidth={1.2}
                      strokeOpacity={0.45}
                      vectorEffect="non-scaling-stroke"
                    />
                    {docsBySystem(s.id).map((d) => {
                      const dp = layout.docPos[d.id]
                      return (
                        <line
                          key={d.id}
                          x1={p.x}
                          y1={p.y}
                          x2={dp.x}
                          y2={dp.y}
                          stroke={s.color}
                          strokeWidth={0.9}
                          strokeOpacity={selDoc === d.id ? 0.9 : 0.28}
                          vectorEffect="non-scaling-stroke"
                        />
                      )
                    })}
                  </g>
                )
              })}
            </svg>

            {/* hub */}
            <Node p={layout.hub}>
              <div className="grid place-items-center rounded-lg border border-brand-500/40 bg-ink-900/80 px-2 py-1 text-center">
                <div className="text-[10px] font-extrabold leading-none text-white">Brain</div>
              </div>
            </Node>

            {/* systems */}
            {SYSTEMS.map((s) => (
              <Node key={s.id} p={layout.sysPos[s.id]}>
                <button
                  onClick={() => {
                    setSelSystem((c) => (c === s.id ? null : s.id))
                    setSelDoc(null)
                  }}
                  className="flex items-center gap-1 rounded-md border px-1.5 py-1 backdrop-blur transition"
                  style={{
                    borderColor: `${s.color}66`,
                    background: `${s.color}1f`,
                    opacity: dim(s.id) ? 0.35 : 1,
                  }}
                >
                  <span style={{ color: s.color }}>
                    <SystemIcon id={s.id} size={12} />
                  </span>
                  <span className="text-[10px] font-bold text-white">{s.short}</span>
                </button>
              </Node>
            ))}

            {/* docs */}
            {DOCS.map((d) => {
              const s = systemById(d.system)
              const selected = selDoc === d.id
              const flashing = pulse === d.id
              return (
                <Node key={d.id} p={layout.docPos[d.id]}>
                  <button
                    onClick={() => setSelDoc((c) => (c === d.id ? null : d.id))}
                    title={d.title}
                    style={{ opacity: dim(d.system) ? 0.25 : 1 }}
                  >
                    <span
                      className={`block rounded-full ring-2 ring-ink-950 ${flashing ? 'animate-pulse-ring' : ''}`}
                      style={{
                        width: selected || flashing ? 13 : 9,
                        height: selected || flashing ? 13 : 9,
                        background: s.color,
                        boxShadow: selected || flashing ? `0 0 0 3px ${s.color}55` : 'none',
                      }}
                    />
                  </button>
                </Node>
              )
            })}
          </div>
        </div>

        {/* detail */}
        {selDoc ? (
          <DocCard doc={docById(selDoc)!} onBack={() => setSelDoc(null)} />
        ) : selSystem ? (
          <SystemCard id={selSystem} onPick={setSelDoc} onBack={() => setSelSystem(null)} />
        ) : (
          <Overview onPick={(id) => setSelSystem(id)} />
        )}
      </div>
    </div>
  )
}

function Node({ p, children }: { p: Pt; children: React.ReactNode }) {
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${p.x}%`, top: `${p.y}%` }}
    >
      {children}
    </div>
  )
}

function Overview({ onPick }: { onPick: (id: SystemId) => void }) {
  return (
    <div>
      <div className="text-xs text-slate-400">
        {DOCS.length} sources across {SYSTEMS.length} systems. Tap a system to zoom in.
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {SYSTEMS.map((s) => (
          <button
            key={s.id}
            onClick={() => onPick(s.id)}
            className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left transition hover:border-white/25"
          >
            <span className="flex items-center gap-1.5 text-xs text-slate-200">
              <span style={{ color: s.color }}>
                <SystemIcon id={s.id} size={13} />
              </span>
              {s.short}
            </span>
            <span className="text-[11px] text-slate-500">{docsBySystem(s.id).length}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SystemCard({
  id,
  onPick,
  onBack,
}: {
  id: SystemId
  onPick: (docId: string) => void
  onBack: () => void
}) {
  const sys = systemById(id)
  const docs = docsBySystem(id)
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <button onClick={onBack} className="mb-2 flex items-center gap-1 text-[11px] text-slate-400 hover:text-white">
        <ChevronLeft size={13} /> all systems
      </button>
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: `${sys.color}22`, color: sys.color }}>
          <SystemIcon id={id} size={16} />
        </span>
        <div>
          <div className="text-sm font-bold text-white">{sys.name}</div>
          <div className="text-[11px] text-slate-400">{sys.category}</div>
        </div>
      </div>
      <div className="mt-2 space-y-1.5">
        {docs.map((d) => (
          <button
            key={d.id}
            onClick={() => onPick(d.id)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.02] p-2 text-left transition hover:border-white/25"
          >
            <div className="text-[13px] font-medium text-slate-100">{d.title}</div>
            <div className="text-[10px] text-slate-500">{d.sensitivity} · {d.verified ? 'verified' : 'unverified'}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function DocCard({ doc, onBack }: { doc: ReturnType<typeof docById>; onBack: () => void }) {
  if (!doc) return null
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <button onClick={onBack} className="mb-2 flex items-center gap-1 text-[11px] text-slate-400 hover:text-white">
        <ChevronLeft size={13} /> back
      </button>
      <div className="flex flex-wrap items-center gap-1.5">
        <SystemBadge id={doc.system} />
        <Pill tone={doc.sensitivity === 'C3 Confidential' ? 'red' : 'slate'}>{doc.sensitivity}</Pill>
      </div>
      <div className="mt-2 text-sm font-bold text-white">{doc.title}</div>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{doc.summary}</p>
      <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Where to find it</div>
        <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-300">
          <MapPin size={13} className="mt-0.5 shrink-0 text-brand-400" /> {doc.location}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <VerifiedBadge verified={doc.verified} when={doc.lastVerified} />
        <a
          href={doc.link}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.preventDefault()}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-300 hover:text-brand-100"
          title={doc.link}
        >
          Open in {systemById(doc.system).short} <ExternalLink size={11} />
        </a>
      </div>
    </div>
  )
}
