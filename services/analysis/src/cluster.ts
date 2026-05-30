/**
 * Stage 1.5 — cluster a window's events into Activities (the unit one SOP is written from).
 * An activity is a run of ≥ minEventsPerActivity consecutive events; a terminal action
 * (submit/save/close) closes the current run. Sub-threshold trailing runs are merged into the
 * previous activity rather than dropped, so we don't lose the tail of a task (M4: be explicit,
 * report what's dropped). Everything in a window already shares one app context.
 */
import {
  type WindowSegment,
  type EventDescription,
  type Activity,
  type PipelineConfig,
  contextKeyOf
} from './schemas'

export interface ClusterResult {
  activities: Activity[]
  /** events that belonged to no activity (a short run with nothing to merge into). */
  droppedEvents: number
}

const TERMINAL = new Set(['submit', 'save', 'close'])

export function clusterWindow(
  window: WindowSegment,
  events: EventDescription[],
  cfg: PipelineConfig
): ClusterResult {
  const contextKey = contextKeyOf(window.activeApp, window.activeWindowTitle)
  const activities: Activity[] = []
  let buf: EventDescription[] = []
  let idx = 0
  let dropped = 0

  const emit = (): void => {
    if (buf.length === 0) return
    const first = buf[0]!
    const last = buf[buf.length - 1]!
    activities.push({
      id: `act_${window.id}_${idx}`,
      sessionId: window.sessionId,
      windowId: window.id,
      label: labelFor(buf, contextKey),
      eventIds: buf.map((e) => e.id),
      startTs: first.timestamp,
      endTs: last.timestamp,
      contextKey
    })
    idx += 1
    buf = []
  }

  for (const ev of events) {
    buf.push(ev)
    if (TERMINAL.has(ev.action) && buf.length >= cfg.minEventsPerActivity) emit()
  }

  // flush the remainder
  if (buf.length >= cfg.minEventsPerActivity) {
    emit()
  } else if (buf.length > 0) {
    if (activities.length > 0) {
      const prev = activities[activities.length - 1]!
      prev.eventIds.push(...buf.map((e) => e.id))
      prev.endTs = buf[buf.length - 1]!.timestamp
    } else {
      dropped += buf.length
    }
    buf = []
  }

  return { activities, droppedEvents: dropped }
}

function labelFor(events: EventDescription[], contextKey: string): string {
  const app = events[0]?.contextParams.app ?? contextKey
  const win = events[0]?.contextParams.window
  const verb = events.some((e) => e.action === 'submit')
    ? 'Submit'
    : events.some((e) => e.action === 'save')
      ? 'Save'
      : events.some((e) => e.action === 'type')
        ? 'Enter'
        : events.some((e) => e.action === 'navigate')
          ? 'Open'
          : 'Review'
  return win ? `${verb} — ${win} (${app})` : `${verb} in ${app}`
}
