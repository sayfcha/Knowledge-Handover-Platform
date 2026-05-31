// Minimal "company journal" — a vertical progress rail of the Compliance Overview
// journey (the SIX Compliance Officer journey: Discover → Investigate → Prepare →
// Implement → Monitor). Purely a status indicator; sits on the left edge of the overlay.
import type { CSSProperties } from 'react'

export type Stage = { key: string; label: string }

// The five phases from the SIX "Compliance Officer Journey & Activities" map.
export const JOURNEY: Stage[] = [
  { key: 'discover', label: 'Discover' },
  { key: 'investigate', label: 'Investigate' },
  { key: 'prepare', label: 'Prepare' },
  { key: 'implement', label: 'Implement' },
  { key: 'monitor', label: 'Monitor' },
]

// currentIndex = the in-progress stage (0-based). Stages before it are done.
// fraction = how far through the current stage (0..1) for the partial fill.
export function JourneyRail({
  currentIndex = 2,
  fraction = 0.5,
  onTrain,
}: {
  currentIndex?: number
  fraction?: number
  onTrain?: (phaseKey: string) => void
}) {
  const n = JOURNEY.length
  const overall = Math.round(((currentIndex + fraction) / n) * 100)
  // Fill height of the vertical track, in % of its span (node centers span 0..100%).
  const fill = ((currentIndex + fraction) / (n - 1)) * 100

  return (
    <div style={railWrap}>
      <div style={railHeader}>
        <div style={railKicker}>Journey</div>
        <div style={railPct}>{overall}%</div>
      </div>

      <div style={trackWrap}>
        <div style={trackBase} />
        <div style={{ ...trackFill, height: `${fill}%` }} />

        {JOURNEY.map((s, i) => {
          const done = i < currentIndex
          const active = i === currentIndex
          return (
            <button
              key={s.key}
              onClick={() => onTrain?.(s.key)}
              title={`Train: ${s.label}`}
              style={{ ...stageRow, top: `${(i / (n - 1)) * 100}%` }}
            >
              <span
                style={{
                  ...node,
                  ...(done ? nodeDone : active ? nodeActive : nodeTodo),
                }}
              >
                {done ? '✓' : ''}
              </span>
              <span
                style={{
                  ...stageLabel,
                  color: done || active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.4)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {s.label}
              </span>
            </button>
          )
        })}
      </div>

      <button style={trainAllBtn} onClick={() => onTrain?.(JOURNEY[currentIndex]?.key ?? 'discover')}>
        🎓 Train
      </button>
    </div>
  )
}

const railWrap: CSSProperties = {
  width: 116,
  flex: '0 0 116px',
  padding: '14px 8px 14px 12px',
  borderRight: '1px solid rgba(255,255,255,0.07)',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  background: 'rgba(0,0,0,0.18)',
}

const railHeader: CSSProperties = { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }
const railKicker: CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,0.5)',
}
const railPct: CSSProperties = { fontSize: 12, fontWeight: 700, color: '#f59e0b' }

const trackWrap: CSSProperties = { position: 'relative', flex: '1 1 auto', marginLeft: 5 }
const trackBase: CSSProperties = {
  position: 'absolute',
  left: 5,
  top: 0,
  bottom: 0,
  width: 2,
  background: 'rgba(255,255,255,0.12)',
  borderRadius: 2,
}
const trackFill: CSSProperties = {
  position: 'absolute',
  left: 5,
  top: 0,
  width: 2,
  background: 'linear-gradient(180deg, #f59e0b, #ef4444)',
  borderRadius: 2,
  transition: 'height 0.4s ease',
}

const stageRow: CSSProperties = {
  position: 'absolute',
  left: 0,
  transform: 'translateY(-50%)',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  background: 'transparent',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  textAlign: 'left',
}

const trainAllBtn: CSSProperties = {
  marginTop: 8,
  flex: '0 0 auto',
  background: 'rgba(245,158,11,0.14)',
  border: '1px solid rgba(245,158,11,0.3)',
  color: '#fde6c4',
  borderRadius: 9,
  padding: '7px 8px',
  fontSize: 11.5,
  fontWeight: 700,
  cursor: 'pointer',
}
const node: CSSProperties = {
  width: 12,
  height: 12,
  borderRadius: 999,
  display: 'grid',
  placeItems: 'center',
  fontSize: 8,
  fontWeight: 800,
  color: '#0b1220',
  flex: '0 0 auto',
  zIndex: 1,
}
const nodeDone: CSSProperties = { background: '#f59e0b' }
const nodeActive: CSSProperties = {
  background: '#fff',
  boxShadow: '0 0 0 3px rgba(245,158,11,0.35)',
}
const nodeTodo: CSSProperties = { background: 'rgba(255,255,255,0.18)' }

const stageLabel: CSSProperties = { fontSize: 11, lineHeight: 1, whiteSpace: 'nowrap' }
