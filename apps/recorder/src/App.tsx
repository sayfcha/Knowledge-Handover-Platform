import { useCallback, useEffect, useState, type JSX } from 'react'
import type {
  CaptureEvent,
  PermissionStatus,
  PipelineError,
  PipelineStats
} from '../shared/types'
import { ConsentScreen } from './components/ConsentScreen'
import { Overlay } from './components/Overlay'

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

  if (consent === null) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-300">
        Loading…
      </div>
    )
  }

  if (!consent) {
    return <ConsentScreen permission={permission} onAccept={handleConsent} />
  }

  return (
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
