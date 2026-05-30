import { useEffect, useState, type JSX } from 'react'
import type {
  CaptureEvent,
  CaptureState,
  PermissionStatus,
  PipelineError,
  PipelineStats
} from '../../shared/types'
import { CaptureIndicator } from './CaptureIndicator'
import { AnnotationPanel } from './AnnotationPanel'

interface Props {
  stats: PipelineStats
  permission: PermissionStatus | null
  lastEvent: CaptureEvent | null
  lastError: PipelineError | null
  exclusions: string[]
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onSaveExclusions: (apps: string[]) => void
  onRevokeConsent: () => void
}

const DOT: Record<CaptureState, string> = {
  running: 'bg-red-500 recording-dot',
  paused: 'bg-amber-400',
  idle: 'bg-slate-500'
}
const LABEL: Record<CaptureState, string> = { running: 'Recording', paused: 'Paused', idle: 'Idle' }

const FIELD =
  'w-full resize-none rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none'

export function Overlay(props: Props): JSX.Element {
  const { stats, lastEvent, lastError, exclusions } = props
  const [showSettings, setShowSettings] = useState(false)
  const [exclText, setExclText] = useState(exclusions.join('\n'))

  useEffect(() => {
    setExclText(exclusions.join('\n'))
  }, [exclusions])

  // Just the first non-empty line of the latest extracted text — a live pulse of progress.
  const firstLine = lastEvent?.ocrBlocks.map((b) => b.text.trim()).find(Boolean)

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-950/55 text-slate-100 shadow-2xl ring-1 ring-white/5 backdrop-blur-2xl">
      {/* Slim header / drag handle */}
      <div className="drag flex items-center justify-between px-3 pt-2.5 pb-1.5">
        <div className="flex items-center gap-2">
          <span className={`inline-block h-2 w-2 rounded-full ${DOT[stats.state]}`} />
          <span className="text-xs font-semibold tracking-wide text-slate-200">
            {LABEL[stats.state]}
          </span>
        </div>
        <div className="no-drag flex items-center gap-0.5 text-slate-400">
          <button
            onClick={() => setShowSettings((v) => !v)}
            title="Settings"
            className={`rounded px-1 hover:text-slate-100 ${showSettings ? 'text-slate-100' : ''}`}
          >
            ⚙
          </button>
          <button
            onClick={() => window.close()}
            title="Close"
            className="rounded px-1 hover:text-slate-100"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Section 1 — controls */}
      <div className="px-3 pb-2.5">
        <CaptureIndicator
          state={stats.state}
          onStart={props.onStart}
          onPause={props.onPause}
          onResume={props.onResume}
          onStop={props.onStop}
        />
      </div>

      {/* Section 2 — data extraction (first line only) */}
      <div className="no-drag px-3 pb-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wide text-slate-400">Data extraction</span>
          <span className="text-[10px] tabular-nums text-slate-500">{stats.framesCaptured} frames</span>
        </div>
        <div className="truncate rounded-lg border border-white/5 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200">
          {firstLine || (stats.state === 'running' ? 'Reading the screen…' : 'No text extracted yet.')}
        </div>
      </div>

      {/* Settings — hidden by default, opened with the gear (nothing removed, just tucked away) */}
      {showSettings && (
        <div className="no-drag space-y-3 border-t border-white/10 px-3 py-3">
          <AnnotationPanel frameId={stats.lastFrameId} />

          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wide text-slate-400">
              Excluded apps (privacy)
            </div>
            <textarea
              value={exclText}
              onChange={(e) => setExclText(e.target.value)}
              rows={3}
              placeholder="One app name per line"
              className={FIELD}
            />
            <div className="flex items-center justify-between">
              <button
                onClick={() =>
                  props.onSaveExclusions(
                    exclText
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  )
                }
                className="rounded-md bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-white/20"
              >
                Save list
              </button>
              <button
                onClick={props.onRevokeConsent}
                className="text-[11px] font-medium text-rose-400 hover:text-rose-300"
              >
                Stop &amp; revoke consent
              </button>
            </div>
          </div>
        </div>
      )}

      {lastError && (
        <div className="border-t border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-300">
          <span className="font-semibold">{lastError.scope}:</span> {lastError.message}
        </div>
      )}
    </div>
  )
}
