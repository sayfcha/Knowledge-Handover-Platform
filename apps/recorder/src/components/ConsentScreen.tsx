import type { JSX } from 'react'
import type { PermissionStatus } from '../../shared/types'

interface Props {
  permission: PermissionStatus | null
  onAccept: () => void | Promise<void>
}

const POINTS = [
  'Screen frames are captured ~once per second while recording is active.',
  'On-screen text is extracted (OCR) to document your workflow steps.',
  'Everything stays on this device — nothing is uploaded or sent over the network.',
  'You can pause or stop recording at any time from the overlay.',
  'Sensitive apps (password managers, banking) are excluded by default.'
]

export function ConsentScreen({ permission, onAccept }: Props): JSX.Element {
  const macDenied = permission?.screen === 'denied' || permission?.screen === 'restricted'

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-slate-950/55 p-4 text-slate-100 shadow-2xl ring-1 ring-white/5 backdrop-blur-2xl">
      <div className="drag mb-3 flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
        <h1 className="text-sm font-semibold">Relay Recorder — Consent</h1>
      </div>

      <div className="no-drag max-h-[60vh] space-y-3 overflow-y-auto pr-1">
        <p className="text-xs leading-relaxed text-slate-300">
          Relay captures how you perform your job so the knowledge can be transferred to a
          new hire. Before anything is recorded, please review and accept:
        </p>

        <ul className="space-y-1.5">
          {POINTS.map((p) => (
            <li key={p} className="flex gap-2 text-xs leading-relaxed text-slate-200">
              <span className="mt-0.5 text-emerald-400">•</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>

        {macDenied && (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-300">
            Screen recording permission is currently denied. Enable it in System Settings →
            Privacy &amp; Security → Screen Recording, then restart the app.
          </p>
        )}
      </div>

      <button
        onClick={() => void onAccept()}
        className="no-drag mt-3 w-full rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
      >
        I understand &amp; consent to recording
      </button>
    </div>
  )
}
