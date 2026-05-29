import type { JSX } from 'react'
import type { CaptureState } from '../../shared/types'

interface Props {
  state: CaptureState
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
}

const DOT: Record<CaptureState, string> = {
  running: 'bg-red-500 recording-dot',
  paused: 'bg-amber-400',
  idle: 'bg-slate-500'
}

const LABEL: Record<CaptureState, string> = {
  running: 'Recording',
  paused: 'Paused',
  idle: 'Idle'
}

export function CaptureIndicator({ state, onStart, onPause, onResume, onStop }: Props): JSX.Element {
  return (
    <div className="no-drag flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className={`inline-block h-2.5 w-2.5 rounded-full ${DOT[state]}`} />
        <span className="text-xs font-medium text-slate-200">{LABEL[state]}</span>
      </div>

      <div className="flex items-center gap-1.5">
        {state === 'idle' && (
          <button
            onClick={onStart}
            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Start
          </button>
        )}
        {state === 'running' && (
          <button
            onClick={onPause}
            className="rounded-md bg-amber-500 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-400"
          >
            Pause
          </button>
        )}
        {state === 'paused' && (
          <button
            onClick={onResume}
            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Resume
          </button>
        )}
        {state !== 'idle' && (
          <button
            onClick={onStop}
            className="rounded-md bg-slate-700 px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-slate-600"
          >
            Stop
          </button>
        )}
      </div>
    </div>
  )
}
