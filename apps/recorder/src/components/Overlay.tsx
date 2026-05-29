import { useEffect, useState, type JSX } from 'react'
import type {
  CaptureEvent,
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

function Metric({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <div className="rounded-md bg-slate-800/60 px-2 py-1.5 text-center">
      <div className="text-sm font-semibold text-slate-100">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div>
    </div>
  )
}

export function Overlay(props: Props): JSX.Element {
  const { stats, lastEvent, lastError, exclusions } = props
  const [showSettings, setShowSettings] = useState(false)
  const [exclText, setExclText] = useState(exclusions.join('\n'))

  useEffect(() => {
    setExclText(exclusions.join('\n'))
  }, [exclusions])

  const ocrPreview = lastEvent?.ocrBlocks
    .map((b) => b.text)
    .filter(Boolean)
    .slice(0, 6)
    .join('\n')

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-700/60 bg-slate-900/85 text-slate-100 backdrop-blur-md">
      {/* Header / drag handle */}
      <div className="drag flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              stats.state === 'running' ? 'bg-red-500 recording-dot' : 'bg-slate-500'
            }`}
          />
          <h1 className="text-sm font-semibold">Relay Recorder</h1>
        </div>
        <button
          onClick={() => window.close()}
          className="no-drag rounded px-1.5 text-slate-400 hover:text-slate-100"
          title="Close"
        >
          ✕
        </button>
      </div>

      <div className="no-drag flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        <CaptureIndicator
          state={stats.state}
          onStart={props.onStart}
          onPause={props.onPause}
          onResume={props.onResume}
          onStop={props.onStop}
        />

        <div className="grid grid-cols-4 gap-1.5">
          <Metric label="Frames" value={stats.framesCaptured} />
          <Metric label="Skipped" value={stats.framesSkipped} />
          <Metric label="OCR" value={stats.ocrBlocksTotal} />
          <Metric label="Queue" value={stats.ocrBacklog} />
        </div>

        {/* Active context */}
        <div className="rounded-md bg-slate-800/40 px-2.5 py-2 text-xs">
          <div className="mb-0.5 text-[10px] uppercase tracking-wide text-slate-400">
            Active window
          </div>
          <div className="truncate text-slate-200">
            {lastEvent?.activeApp ?? '—'}
            {lastEvent?.activeWindowTitle ? ` · ${lastEvent.activeWindowTitle}` : ''}
          </div>
        </div>

        {/* OCR preview */}
        <div className="rounded-md bg-slate-800/40 px-2.5 py-2">
          <div className="mb-1 text-[10px] uppercase tracking-wide text-slate-400">
            Latest extracted text
          </div>
          <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-[11px] leading-snug text-slate-300">
            {ocrPreview || 'No text extracted yet.'}
          </pre>
        </div>

        <AnnotationPanel frameId={stats.lastFrameId} />

        {/* Exclusions */}
        <div>
          <button
            onClick={() => setShowSettings((v) => !v)}
            className="text-[11px] font-medium text-slate-400 hover:text-slate-200"
          >
            {showSettings ? '▾ Hide excluded apps' : '▸ Excluded apps (privacy)'}
          </button>
          {showSettings && (
            <div className="mt-2 space-y-2">
              <textarea
                value={exclText}
                onChange={(e) => setExclText(e.target.value)}
                rows={4}
                placeholder="One app name per line"
                className="w-full resize-none rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                onClick={() =>
                  props.onSaveExclusions(
                    exclText
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  )
                }
                className="rounded-md bg-slate-700 px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-slate-600"
              >
                Save list
              </button>
            </div>
          )}
        </div>

        {/* Consent revocation — stops capture and returns to the consent gate */}
        <div className="border-t border-slate-700/50 pt-2">
          <button
            onClick={props.onRevokeConsent}
            className="text-[11px] font-medium text-red-400 hover:text-red-300"
          >
            Stop recording &amp; revoke consent
          </button>
        </div>
      </div>

      {lastError && (
        <div className="border-t border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-300">
          <span className="font-semibold">{lastError.scope}:</span> {lastError.message}
        </div>
      )}
    </div>
  )
}
