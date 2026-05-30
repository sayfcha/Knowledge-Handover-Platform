import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { MapPin, ExternalLink, FileText, Layers, ShieldAlert } from 'lucide-react'
import { SYSTEMS, DOCS, docsBySystem, systemById, docById } from '../data/sources'
import type { KnowledgeDoc, KnowledgeSystem, SystemId } from '../types'
import { SystemBadge, SystemIcon, VerifiedBadge, Pill, MotionCard } from './common'
import { useNav } from '../store/nav'

interface Pt {
  x: number
  y: number
}

export function Sources() {
  const [selSystem, setSelSystem] = useState<SystemId | null>(null)
  const [selDoc, setSelDoc] = useState<string | null>(null)
  const [hover, setHover] = useState<SystemId | null>(null)
  const [pulse, setPulse] = useState<string | null>(null)
  const { focusDocId, clearFocus } = useNav()
  const pulseTimer = useRef<number | null>(null)

  // Arriving from a "View in Knowledge graph" citation → select + flash that doc.
  useEffect(() => {
    if (!focusDocId) return
    const d = docById(focusDocId)
    if (d) {
      setSelSystem(d.system)
      setSelDoc(d.id)
      setPulse(d.id)
      if (pulseTimer.current) window.clearTimeout(pulseTimer.current)
      pulseTimer.current = window.setTimeout(() => setPulse(null), 2200)
    }
    clearFocus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDocId])

  // ── deterministic radial layout in a 0..100 space ──
  const layout = useMemo(() => {
    const hub: Pt = { x: 50, y: 50 }
    const sysPos: Record<string, Pt> = {}
    const docPos: Record<string, Pt> = {}
    const n = SYSTEMS.length
    SYSTEMS.forEach((s, i) => {
      const a = (-90 + (360 / n) * i) * (Math.PI / 180)
      sysPos[s.id] = { x: 50 + 34 * Math.cos(a), y: 50 + 30 * Math.sin(a) }
      const docs = docsBySystem(s.id)
      docs.forEach((d, j) => {
        // bounded angular step + alternating radius so many docs don't collide
        const step = Math.min(0.26, 0.62 / Math.max(docs.length - 1, 1))
        const da = a + (j - (docs.length - 1) / 2) * step
        const rx = 46 + (j % 2) * 5
        const ry = 42 + (j % 2) * 5
        docPos[d.id] = { x: 50 + rx * Math.cos(da), y: 50 + ry * Math.sin(da) }
      })
    })
    return { hub, sysPos, docPos }
  }, [])

  const activeSystem = selSystem ?? hover
  const dim = (sysId: SystemId) => activeSystem !== null && activeSystem !== sysId

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Knowledge Sources</h1>
        <p className="mt-1 text-sm text-slate-400">
          Where each piece of Jacob's knowledge actually lives — mapped across the systems SIX runs on.
          Every answer in <span className="text-slate-200">Ask Jacob</span> traces back to here.
        </p>
      </div>

      {/* legend */}
      <div className="flex flex-wrap gap-2">
        {SYSTEMS.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setSelSystem((cur) => (cur === s.id ? null : s.id))
              setSelDoc(null)
            }}
            onMouseEnter={() => setHover(s.id)}
            onMouseLeave={() => setHover(null)}
            className={`chip border transition ${selSystem === s.id ? 'ring-1 ring-white/40' : ''}`}
            style={{ color: s.color, borderColor: `${s.color}55`, background: `${s.color}18` }}
          >
            <SystemIcon id={s.id} size={12} /> {s.short}
            <span className="text-[10px] opacity-70">{docsBySystem(s.id).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* graph */}
        <MotionCard className="relative col-span-2 overflow-hidden p-2">
          <div className="relative h-[560px] w-full">
            <div
              className="absolute inset-0 transition-transform duration-500 ease-out"
              style={{
                transformOrigin: `${selSystem ? layout.sysPos[selSystem].x : 50}% ${
                  selSystem ? layout.sysPos[selSystem].y : 50
                }%`,
                transform: selSystem ? 'scale(1.25)' : 'scale(1)',
              }}
            >
            {/* connecting lines */}
            <svg
              className="absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {SYSTEMS.map((s) => {
                const p = layout.sysPos[s.id]
                const faded = dim(s.id)
                return (
                  <g key={s.id} opacity={faded ? 0.12 : 1}>
                    <line
                      x1={layout.hub.x}
                      y1={layout.hub.y}
                      x2={p.x}
                      y2={p.y}
                      stroke={s.color}
                      strokeWidth={1.4}
                      strokeOpacity={0.5}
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
                          strokeWidth={1}
                          strokeOpacity={selDoc === d.id ? 0.9 : 0.3}
                          vectorEffect="non-scaling-stroke"
                        />
                      )
                    })}
                  </g>
                )
              })}
            </svg>

            {/* hub */}
            <NodeAt p={layout.hub}>
              <div className="grid place-items-center rounded-2xl border border-brand-500/40 bg-ink-900/80 px-4 py-3 text-center shadow-glow">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-brand-500">
                  SIX
                </div>
                <div className="text-sm font-extrabold text-white">Company Brain</div>
              </div>
            </NodeAt>

            {/* system nodes */}
            {SYSTEMS.map((s) => (
              <NodeAt key={s.id} p={layout.sysPos[s.id]}>
                <motion.button
                  whileHover={{ scale: 1.06 }}
                  onMouseEnter={() => setHover(s.id)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => {
                    setSelSystem((cur) => (cur === s.id ? null : s.id))
                    setSelDoc(null)
                  }}
                  className="flex items-center gap-2 rounded-xl border px-3 py-2 backdrop-blur transition"
                  style={{
                    borderColor: `${s.color}66`,
                    background: `${s.color}1f`,
                    opacity: dim(s.id) ? 0.35 : 1,
                  }}
                >
                  <span style={{ color: s.color }}>
                    <SystemIcon id={s.id} size={16} />
                  </span>
                  <span className="text-xs font-bold text-white">{s.short}</span>
                </motion.button>
              </NodeAt>
            ))}

            {/* doc nodes */}
            {DOCS.map((d) => {
              const s = systemById(d.system)
              const faded = dim(d.system)
              const selected = selDoc === d.id
              const flashing = pulse === d.id
              return (
                <NodeAt key={d.id} p={layout.docPos[d.id]}>
                  <button
                    onClick={() => setSelDoc((cur) => (cur === d.id ? null : d.id))}
                    onMouseEnter={() => setHover(d.system)}
                    onMouseLeave={() => setHover(null)}
                    title={d.title}
                    className="group grid place-items-center"
                    style={{ opacity: faded ? 0.25 : 1 }}
                  >
                    <span
                      className={`block rounded-full ring-2 ring-ink-950 transition group-hover:scale-125 ${
                        flashing ? 'animate-pulse-ring' : ''
                      }`}
                      style={{
                        width: selected || flashing ? 16 : 11,
                        height: selected || flashing ? 16 : 11,
                        background: s.color,
                        boxShadow: selected || flashing ? `0 0 0 4px ${s.color}55` : 'none',
                      }}
                    />
                  </button>
                </NodeAt>
              )
            })}
            </div>
          </div>
        </MotionCard>

        {/* detail panel */}
        <div className="lg:col-span-1">
          {selDoc ? (
            <DocDetail doc={DOCS.find((d) => d.id === selDoc)!} onPickSystem={(id) => { setSelSystem(id); setSelDoc(null) }} />
          ) : selSystem ? (
            <SystemDetail
              system={systemById(selSystem)}
              onPickDoc={setSelDoc}
            />
          ) : (
            <Overview onPickSystem={(id) => setSelSystem(id)} />
          )}
        </div>
      </div>
    </div>
  )
}

function NodeAt({ p, children }: { p: Pt; children: React.ReactNode }) {
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${p.x}%`, top: `${p.y}%` }}
    >
      {children}
    </div>
  )
}

function Overview({ onPickSystem }: { onPickSystem: (id: SystemId) => void }) {
  const sensCounts = DOCS.reduce<Record<string, number>>((acc, d) => {
    acc[d.sensitivity] = (acc[d.sensitivity] ?? 0) + 1
    return acc
  }, {})
  const verified = DOCS.filter((d) => d.verified).length
  return (
    <MotionCard className="p-5">
      <h3 className="text-base font-bold text-white">Overview</h3>
      <p className="mt-1 text-sm text-slate-400">
        Click a system or a node to inspect what's stored there and how to reach it.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat icon={<Layers size={15} className="text-sky-300" />} label="Documents" value={String(DOCS.length)} />
        <Stat icon={<FileText size={15} className="text-violet-300" />} label="Systems" value={String(SYSTEMS.length)} />
        <Stat icon={<ShieldAlert size={15} className="text-emerald-300" />} label="Verified" value={`${verified}/${DOCS.length}`} />
        <Stat icon={<MapPin size={15} className="text-brand-500" />} label="Confidential" value={String(sensCounts['C3 Confidential'] ?? 0)} />
      </div>

      <div className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Systems</div>
      <div className="mt-2 space-y-1.5">
        {SYSTEMS.map((s) => (
          <button
            key={s.id}
            onClick={() => onPickSystem(s.id)}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-left transition hover:border-white/25"
          >
            <span className="flex items-center gap-2 text-sm text-slate-200">
              <span style={{ color: s.color }}><SystemIcon id={s.id} size={14} /></span>
              {s.name}
            </span>
            <span className="text-xs text-slate-500">{docsBySystem(s.id).length}</span>
          </button>
        ))}
      </div>
    </MotionCard>
  )
}

function SystemDetail({ system, onPickDoc }: { system: KnowledgeSystem; onPickDoc: (id: string) => void }) {
  const docs = docsBySystem(system.id)
  return (
    <MotionCard className="p-5">
      <div className="flex items-center gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `${system.color}22`, color: system.color }}>
          <SystemIcon id={system.id} size={20} />
        </span>
        <div>
          <div className="text-base font-bold text-white">{system.name}</div>
          <div className="text-xs text-slate-400">{system.category}</div>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">{system.blurb}</p>

      <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Stored here ({docs.length})
      </div>
      <div className="mt-2 space-y-2">
        {docs.map((d) => (
          <button
            key={d.id}
            onClick={() => onPickDoc(d.id)}
            className="flex w-full items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-white/25"
          >
            <FileText size={15} className="mt-0.5 shrink-0 text-slate-400" />
            <div>
              <div className="text-sm font-medium text-slate-100">{d.title}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{d.sensitivity} · {d.verified ? 'verified' : 'unverified'}</div>
            </div>
          </button>
        ))}
      </div>
    </MotionCard>
  )
}

function DocDetail({ doc, onPickSystem }: { doc: KnowledgeDoc; onPickSystem: (id: SystemId) => void }) {
  return (
    <MotionCard className="p-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={() => onPickSystem(doc.system)}>
          <SystemBadge id={doc.system} />
        </button>
        <Pill tone="slate">{doc.docType}</Pill>
        <Pill tone={doc.sensitivity === 'C3 Confidential' ? 'red' : 'slate'}>{doc.sensitivity}</Pill>
      </div>

      <h3 className="mt-3 text-lg font-bold leading-snug text-white">{doc.title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{doc.summary}</p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300">
        <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" />
        <span>{doc.location}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <VerifiedBadge verified={doc.verified} when={doc.lastVerified} />
        {doc.topics.map((t) => (
          <Pill key={t} tone="slate">{t}</Pill>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-slate-500">Owner: {doc.owner}</span>
        <a
          href={doc.link}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.preventDefault()}
          className="btn-ghost !py-2"
          title={doc.link}
        >
          Open in {systemById(doc.system).short} <ExternalLink size={14} />
        </a>
      </div>
    </MotionCard>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-slate-400">
        {icon} {label}
      </div>
      <div className="mt-0.5 text-xl font-extrabold text-white">{value}</div>
    </div>
  )
}
