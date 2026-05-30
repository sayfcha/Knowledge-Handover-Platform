/**
 * Stage 0 — keyframe selection. dHash is a SELECTOR only (it never reaches the model).
 * Two jobs:
 *   1. dedup near-identical frames the capture-time diff let through (Hamming ≤ threshold);
 *   2. enforce a HARD per-session keyframe budget — and report what was dropped, never
 *      silently truncate (M4). The budget is the cost guardrail: a VLM call per keyframe is
 *      expensive, so 8h × 1fps = 28,800 frames must be cut to a few hundred before perception.
 */
import { type FrameRecord, type PipelineConfig, hammingDistance } from './schemas'

export interface SelectionReport {
  framesIn: number
  kept: number
  droppedDuplicate: number
  droppedOverBudget: number
}

export interface SelectionResult {
  kept: FrameRecord[]
  report: SelectionReport
}

export function selectKeyframes(frames: FrameRecord[], cfg: PipelineConfig): SelectionResult {
  const sorted = [...frames].sort((a, b) => a.timestamp - b.timestamp)

  // 1) perceptual dedup against the last RETAINED frame
  const deduped: FrameRecord[] = []
  let lastHash: string | undefined
  let droppedDuplicate = 0
  for (const f of sorted) {
    if (lastHash !== undefined && f.dhash !== undefined) {
      if (hammingDistance(f.dhash, lastHash) <= cfg.dedupHammingThreshold) {
        droppedDuplicate += 1
        continue
      }
    }
    deduped.push(f)
    if (f.dhash !== undefined) lastHash = f.dhash
  }

  // 2) hard budget cap via uniform subsampling (keeps temporal coverage, not just the head)
  let kept = deduped
  let droppedOverBudget = 0
  if (deduped.length > cfg.maxKeyframesPerSession) {
    const stride = deduped.length / cfg.maxKeyframesPerSession
    const sampled: FrameRecord[] = []
    for (let i = 0; i < cfg.maxKeyframesPerSession; i++) {
      const frame = deduped[Math.floor(i * stride)]
      if (frame) sampled.push(frame)
    }
    droppedOverBudget = deduped.length - sampled.length
    kept = sampled
  }

  return {
    kept,
    report: {
      framesIn: frames.length,
      kept: kept.length,
      droppedDuplicate,
      droppedOverBudget
    }
  }
}
