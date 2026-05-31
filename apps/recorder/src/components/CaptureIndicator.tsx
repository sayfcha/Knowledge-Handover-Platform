import type { JSX } from 'react'
import type { CaptureState } from '../../shared/types'

interface Props {
  state: CaptureState
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
}

// Dark translucent buttons with white text and just a faint colour cue (ring) per action.
const BTN =
  'flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white ring-1 ring-inset transition disabled:cursor-not-allowed disabled:opacity-30'
const START = `${BTN} bg-emerald-950/50 ring-emerald-400/25 hover:bg-emerald-900/60`
const PAUSE = `${BTN} bg-amber-950/50 ring-amber-300/25 hover:bg-amber-900/60`
const STOP = `${BTN} bg-rose-950/50 ring-rose-400/25 hover:bg-rose-900/60`

/** Start · Pause/Resume · Stop — all three always visible, enabled per capture state. */
export function CaptureIndicator({ state, onStart, onPause, onResume, onStop }: Props): JSX.Element {
  const idle = state === 'idle'
  const running = state === 'running'
  const paused = state === 'paused'

  return (
    <div className="no-drag flex items-center gap-1.5">
      <button onClick={onStart} disabled={!idle} className={START}>
        Start
      </button>

      {paused ? (
        <button onClick={onResume} className={START}>
          Resume
        </button>
      ) : (
        <button onClick={onPause} disabled={!running} className={PAUSE}>
          Pause
        </button>
      )}

      <button onClick={onStop} disabled={idle} className={STOP}>
        Stop
      </button>
    </div>
  )
}
