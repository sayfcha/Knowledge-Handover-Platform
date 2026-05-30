import type { JSX } from 'react'
import type { CaptureState } from '../../shared/types'

interface Props {
  state: CaptureState
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
}

const BTN =
  'flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-35'

/** Start · Pause/Resume · Stop — all three always visible, enabled per capture state. */
export function CaptureIndicator({ state, onStart, onPause, onResume, onStop }: Props): JSX.Element {
  const idle = state === 'idle'
  const running = state === 'running'
  const paused = state === 'paused'

  return (
    <div className="no-drag flex items-center gap-1.5">
      <button
        onClick={onStart}
        disabled={!idle}
        className={`${BTN} bg-emerald-500/85 text-white hover:bg-emerald-400`}
      >
        Start
      </button>

      {paused ? (
        <button
          onClick={onResume}
          className={`${BTN} bg-emerald-500/85 text-white hover:bg-emerald-400`}
        >
          Resume
        </button>
      ) : (
        <button
          onClick={onPause}
          disabled={!running}
          className={`${BTN} bg-amber-400/90 text-slate-900 hover:bg-amber-300`}
        >
          Pause
        </button>
      )}

      <button
        onClick={onStop}
        disabled={idle}
        className={`${BTN} bg-rose-500/85 text-white hover:bg-rose-400`}
      >
        Stop
      </button>
    </div>
  )
}
