// Native floating-pill overlay shell. Same Relay brain (Ask Jacob + Knowledge),
// rendered as the *whole* Electron window: transparent background so the OS desktop
// shows through, OS-level drag from the header, and collapse-to-pill that physically
// resizes the window via the preload bridge. Falls back to a self-contained dark card
// when opened in a plain browser (no window.relayOverlay).
import { useEffect, useState, type CSSProperties } from 'react'
import { NavProvider, useNav } from '../store/nav'
import { AskPanel } from '../components/AskPanel'
import { KnowledgePanel } from '../components/KnowledgePanel'
import { JourneyRail } from './JourneyRail'
import { TrainingChat } from './TrainingChat'

declare global {
  interface Window {
    relayOverlay?: {
      setSize: (w: number, h: number) => void
      minimize: () => void
      close: () => void
      platform: string
    }
  }
}

const EXPANDED = { w: 520, h: 760 } // taller, more vertical; includes the journey rail
const PILL = { w: 300, h: 60 }

const TABS = [
  { id: 'assist', label: 'Ask Jacob' },
  { id: 'sources', label: 'Knowledge' },
] as const

const inElectron = typeof window !== 'undefined' && !!window.relayOverlay

export function OverlayApp() {
  // Flag the document so index.css makes <body> transparent — the real desktop then
  // shows through behind the floating pill instead of the app's dark background.
  useEffect(() => {
    if (inElectron) document.documentElement.setAttribute('data-overlay', '')
    return () => document.documentElement.removeAttribute('data-overlay')
  }, [])

  return (
    <NavProvider>
      <OverlayShell />
    </NavProvider>
  )
}

function OverlayShell() {
  const { view, setView } = useNav()
  const [collapsed, setCollapsed] = useState(false)
  const [trainingPhase, setTrainingPhase] = useState<string | null>(null)

  // Keep the native window size in lockstep with the collapsed/expanded UI state.
  useEffect(() => {
    const next = collapsed ? PILL : EXPANDED
    window.relayOverlay?.setSize(next.w, next.h)
  }, [collapsed])

  return (
    <div style={rootStyle}>
      <div style={collapsed ? collapsedShell : shellStyle}>
        <Header
          collapsed={collapsed}
          onToggle={() => setCollapsed((c) => !c)}
          onClose={() => window.relayOverlay?.close()}
        />
        {!collapsed && (
          <div style={bodyRow}>
            <JourneyRail currentIndex={0} fraction={0} onTrain={setTrainingPhase} />
            <div style={rightCol}>
              {trainingPhase ? (
                <TrainingChat phaseKey={trainingPhase} onClose={() => setTrainingPhase(null)} />
              ) : (
                <>
                  <Segmented view={view} setView={setView} />
                  {/* Keep BOTH panels mounted and just toggle visibility, so switching
                      tabs preserves each panel's state (the Ask Jacob conversation, the
                      Knowledge graph selection) instead of resetting on unmount. */}
                  <div style={{ ...panelBody, display: view === 'assist' ? 'block' : 'none' }}>
                    <AskPanel />
                  </div>
                  <div style={{ ...panelBody, display: view === 'sources' ? 'block' : 'none' }}>
                    <KnowledgePanel />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Header({
  collapsed,
  onToggle,
  onClose,
}: {
  collapsed: boolean
  onToggle: () => void
  onClose: () => void
}) {
  return (
    <div style={headerStyle}>
      <div style={brandWrap} onDoubleClick={onToggle} title="Double-click to collapse / expand">
        <div style={brandDot} />
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: 0.2 }}>Jacob</div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>
            {collapsed ? 'Click ▢ to open' : 'Company Brain'}
          </div>
        </div>
      </div>
      <div style={actions}>
        <button style={iconBtn} onClick={onToggle} title={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? '▢' : '—'}
        </button>
        {inElectron && (
          <button style={iconBtn} onClick={onClose} title="Close">
            ✕
          </button>
        )}
      </div>
    </div>
  )
}

function Segmented({
  view,
  setView,
}: {
  view: string
  setView: (v: 'assist' | 'sources') => void
}) {
  return (
    <div style={segmentWrap}>
      {TABS.map((t) => {
        const active = view === t.id
        return (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            style={{ ...segmentBtn, ...(active ? segmentActive : {}) }}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

// `-webkit-app-region: drag` lets the user move the whole OS window by the header;
// interactive controls opt back out with `no-drag`.
const drag = { WebkitAppRegion: 'drag' } as CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties

const rootStyle: CSSProperties = {
  width: '100vw',
  height: '100vh',
  margin: 0,
  padding: 0,
  background: inElectron ? 'transparent' : 'radial-gradient(circle at 30% 20%, #1f2937, #0b1220 70%)',
  overflow: 'hidden',
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
}

const shellStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  boxSizing: 'border-box',
  background: 'rgba(17,24,39,0.94)',
  border: '1px solid rgba(255,255,255,0.10)',
  borderRadius: 16,
  boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
  color: 'white',
  overflow: 'hidden',
  backdropFilter: 'blur(14px)',
}

const collapsedShell: CSSProperties = {
  ...shellStyle,
  borderRadius: 999,
}

const headerStyle: CSSProperties = {
  ...drag,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '7px 12px',
  borderBottom: '1px solid rgba(255,255,255,0.06)',
  userSelect: 'none',
  flex: '0 0 auto',
}

const brandWrap: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
}

const actions: CSSProperties = { ...noDrag, display: 'flex', alignItems: 'center', gap: 6 }

const brandDot: CSSProperties = {
  width: 12,
  height: 12,
  borderRadius: 999,
  background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
  flex: '0 0 auto',
}

const iconBtn: CSSProperties = {
  ...noDrag,
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.1)',
  color: 'white',
  borderRadius: 8,
  width: 28,
  height: 28,
  cursor: 'pointer',
  fontSize: 13,
  lineHeight: '1',
}

const segmentWrap: CSSProperties = {
  display: 'flex',
  gap: 4,
  padding: 8,
  background: 'rgba(0,0,0,0.25)',
  margin: 12,
  borderRadius: 12,
  flex: '0 0 auto',
}

const segmentBtn: CSSProperties = {
  flex: 1,
  padding: '8px 10px',
  borderRadius: 9,
  border: 'none',
  background: 'transparent',
  color: 'rgba(255,255,255,0.65)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
}

const segmentActive: CSSProperties = {
  background: 'rgba(255,255,255,0.12)',
  color: 'white',
}

const panelBody: CSSProperties = {
  flex: '1 1 auto',
  minHeight: 0,
  padding: '0 12px 12px',
  overflowY: 'auto',
}

// Below the header: journey rail on the left, the tabbed content column on the right.
const bodyRow: CSSProperties = {
  display: 'flex',
  flex: '1 1 auto',
  minHeight: 0,
}

const rightCol: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 auto',
  minWidth: 0,
}
