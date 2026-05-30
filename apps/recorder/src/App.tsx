import { useCallback, useEffect, useRef, useState, type JSX, type ReactNode } from 'react'
import type {
  CaptureEvent,
  PermissionStatus,
  PipelineError,
  PipelineStats
} from '../shared/types'
import { ConsentScreen } from './components/ConsentScreen'
import { Overlay } from './components/Overlay'

/** Measures the rendered card and tells main to resize the frameless window to hug it. */
function AutoSize({ children }: { children: ReactNode }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const report = (): void => void window.api.resizeHeight(el.offsetHeight)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // p-2 leaves room for the card's shadow; this padded box is what the window sizes to.
  return (
    <div ref={ref} className="p-2">
      {children}
    </div>
  )
}

const INITIAL_STATS: PipelineStats = {
  state: 'idle',
  sessionId: null,
  framesCaptured: 0,
  framesSkipped: 0,
  ocrBlocksTotal: 0,
  ocrBacklog: 0,
  lastFrameId: null,
  lastEventAt: null
}

export default function App(): JSX.Element {
  const [consent, setConsent] = useState<boolean | null>(null)
  const [permission, setPermission] = useState<PermissionStatus | null>(null)
  const [stats, setStats] = useState<PipelineStats>(INITIAL_STATS)
  const [lastEvent, setLastEvent] = useState<CaptureEvent | null>(null)
  const [lastError, setLastError] = useState<PipelineError | null>(null)
  const [exclusions, setExclusionsState] = useState<string[]>([])

  useEffect(() => {
    void (async () => {
      const [c, p, s, ex] = await Promise.all([
        window.api.getConsent(),
        window.api.getPermissionStatus(),
        window.api.getStats(),
        window.api.getExclusions()
      ])
      setConsent(c)
      setPermission(p)
      setStats(s)
      setExclusionsState(ex)
    })()

    const offStats = window.api.onStats(setStats)
    const offEvent = window.api.onCaptureEvent(setLastEvent)
    const offError = window.api.onError(setLastError)
    return () => {
      offStats()
      offEvent()
      offError()
    }
  }, [])

  const handleConsent = useCallback(async () => {
    const granted = await window.api.setConsent(true)
    setConsent(granted)
    // Requesting consent is the natural moment to trigger the OS screen-recording prompt.
    setPermission(await window.api.requestScreenAccess())
  }, [])

  const revokeConsent = useCallback(async () => {
    // Backend stops capture on revocation; UI returns to the consent gate.
    setConsent(await window.api.setConsent(false))
  }, [])

  const start = useCallback(async () => setStats(await window.api.startCapture()), [])
  const pause = useCallback(async () => setStats(await window.api.pauseCapture()), [])
  const resume = useCallback(async () => setStats(await window.api.resumeCapture()), [])
  const stop = useCallback(async () => setStats(await window.api.stopCapture()), [])

  const saveExclusions = useCallback(async (apps: string[]) => {
    setExclusionsState(await window.api.setExclusions(apps))
  }, [])

  let content: JSX.Element
  if (consent === null) {
    content = (
      <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-slate-950/55 px-4 py-6 text-sm text-slate-300 shadow-2xl backdrop-blur-2xl">
        Loading…
      </div>
    )
  } else if (!consent) {
    content = <ConsentScreen permission={permission} onAccept={handleConsent} />
  } else {
    content = (
      <Overlay
        stats={stats}
        permission={permission}
        lastEvent={lastEvent}
        lastError={lastError}
        exclusions={exclusions}
        onStart={start}
        onPause={pause}
        onResume={resume}
        onStop={stop}
        onSaveExclusions={saveExclusions}
        onRevokeConsent={revokeConsent}
      />
    )
  }

  return <AutoSize>{content}</AutoSize>
}
