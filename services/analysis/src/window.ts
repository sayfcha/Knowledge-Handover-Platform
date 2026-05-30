/**
 * Stage 1 — windowing. Group selected keyframes into coherent temporal segments before
 * perception. Deliberately DUMB (M4): a new window starts when the app/window context
 * changes, the time span exceeds the cap (~100 s), or the frame cap is hit. No embeddings —
 * time + context segmentation is enough and far easier to debug for a 3-day build.
 */
import { type FrameRecord, type WindowSegment, type PipelineConfig, contextKeyOf } from './schemas'

export function buildWindows(
  sessionId: string,
  frames: FrameRecord[],
  cfg: PipelineConfig
): WindowSegment[] {
  const windows: WindowSegment[] = []
  let current: FrameRecord[] = []
  let windowIndex = 0

  const flush = (): void => {
    if (current.length === 0) return
    const first = current[0]!
    const last = current[current.length - 1]!
    windows.push({
      id: `w_${sessionId}_${windowIndex}`,
      sessionId,
      startTs: first.timestamp,
      endTs: last.timestamp,
      frameIds: current.map((f) => f.id),
      activeApp: first.activeApp,
      activeWindowTitle: first.activeWindowTitle
    })
    windowIndex += 1
    current = []
  }

  for (const f of frames) {
    if (current.length > 0) {
      const start = current[0]!
      const ctxChanged =
        contextKeyOf(f.activeApp, f.activeWindowTitle) !==
        contextKeyOf(start.activeApp, start.activeWindowTitle)
      const tooLong = f.timestamp - start.timestamp > cfg.windowMaxSpanMs
      const tooMany = current.length >= cfg.windowMaxFrames
      if (ctxChanged || tooLong || tooMany) flush()
    }
    current.push(f)
  }
  flush()

  return windows
}
