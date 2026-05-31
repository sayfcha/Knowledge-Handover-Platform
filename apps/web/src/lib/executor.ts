import type { Playbook, PlaybookStep } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Playbook executor — the heart of the differentiator. It walks the expert's
// decision procedure step by step, pausing at `clarify` nodes for input and
// auto-advancing through `reasoning` / `lookup` nodes until a terminal
// (`answer` / `escalate`) is reached. The growing trace is what we render
// on-screen, step by step.
// ─────────────────────────────────────────────────────────────────────────────

export interface TraceEntry {
  step: PlaybookStep
  chosenOptionId?: string
  chosenLabel?: string
}

export interface ExecState {
  playbook: Playbook
  trace: TraceEntry[]
  currentStepId: string | null // null === finished
}

export function startExec(playbook: Playbook): ExecState {
  return advanceAuto({
    playbook,
    trace: [{ step: playbook.steps[playbook.startStep] }],
    currentStepId: playbook.startStep,
  })
}

export const currentStep = (s: ExecState): PlaybookStep | null =>
  s.currentStepId ? s.playbook.steps[s.currentStepId] : null

export const isTerminal = (step: PlaybookStep) => step.kind === 'answer' || step.kind === 'escalate'

/** Apply the user's choice at the current `clarify` step. */
export function choose(state: ExecState, optionId: string): ExecState {
  const step = currentStep(state)
  if (!step || !step.options) return state
  const opt = step.options.find((o) => o.id === optionId)
  if (!opt) return state

  // annotate the current trace entry with the choice
  const trace = state.trace.map((t, i) =>
    i === state.trace.length - 1 ? { ...t, chosenOptionId: opt.id, chosenLabel: opt.label } : t,
  )
  const nextStep = state.playbook.steps[opt.next]
  return advanceAuto({
    playbook: state.playbook,
    trace: [...trace, { step: nextStep }],
    currentStepId: opt.next,
  })
}

/** Auto-advance through non-interactive steps (reasoning / lookup) until we hit
 *  a clarify node or a terminal node. */
function advanceAuto(state: ExecState): ExecState {
  let s = state
  // guard against malformed loops
  for (let i = 0; i < 50; i++) {
    const step = currentStep(s)
    if (!step) break
    if (step.kind === 'clarify') break
    if (isTerminal(step)) {
      s = { ...s, currentStepId: null }
      break
    }
    // reasoning / lookup → follow `next`
    if (step.next) {
      const nextStep = s.playbook.steps[step.next]
      s = { ...s, trace: [...s.trace, { step: nextStep }], currentStepId: step.next }
    } else {
      s = { ...s, currentStepId: null }
      break
    }
  }
  return s
}

export const finalEntry = (s: ExecState): TraceEntry | null => {
  const last = s.trace[s.trace.length - 1]
  return last && isTerminal(last.step) ? last : null
}
