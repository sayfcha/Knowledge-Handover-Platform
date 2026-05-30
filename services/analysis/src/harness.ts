/**
 * Validation harness. Runs the full pipeline on the labelled sample session and scores it
 * against ground truth, so we can sanity-check the design BEFORE trusting it on real
 * captures (and before wiring real Claude). The metrics map directly to the risks the
 * architecture review flagged:
 *
 *   frameBudgetSavings        → is dedup actually cutting the VLM bill? (M4)
 *   ocrErrorRate              → how lossy is the evidence channel? (motivates native OCR, M6)
 *   actionRecognitionAccuracy → does neighbour-aware perception read the right verb? (M1)
 *   verbatimValuePrecision    → of values we VERIFIED, how many are actually correct?
 *   verbatimValueCoverage     → of the values that matter, how many did we capture correctly?
 *   unverifiedValueCount      → how many emitted values had NO on-screen evidence? (M3 guard)
 */
import { analyzeSession, type AnalysisResult } from './pipeline'
import { MockModelProvider } from './provider'
import { sampleFrames, GROUND_TRUTH, SAMPLE_SESSION_ID } from './fixtures'
import { valueVerified, characterErrorRate } from './util'
import { DEFAULT_PIPELINE_CONFIG, type ModelProvider } from './schemas'

export interface HarnessMetrics {
  framesIn: number
  keyframesKept: number
  frameBudgetSavings: number
  windows: number
  events: number
  activities: number
  sops: number
  ocrErrorRate: number
  actionRecognitionCoherence: number
  actionRecognitionAccuracy: number
  verbatimValuePrecision: number
  verbatimValueCoverage: number
  unverifiedValueCount: number
}

export interface HarnessOutput {
  metrics: HarnessMetrics
  result: AnalysisResult
}

export async function runHarness(
  provider: ModelProvider = new MockModelProvider()
): Promise<HarnessOutput> {
  const frames = sampleFrames()
  const result = await analyzeSession(SAMPLE_SESSION_ID, frames, provider, DEFAULT_PIPELINE_CONFIG, T_FIXED)

  // --- frame budget ---
  const framesIn = result.selection.framesIn
  const keyframesKept = result.selection.kept
  const frameBudgetSavings = framesIn ? 1 - keyframesKept / framesIn : 0

  // --- OCR error rate over labelled misreads ---
  const ocrErrorRate = GROUND_TRUTH.ocrErrors.length
    ? GROUND_TRUTH.ocrErrors.reduce((s, e) => s + characterErrorRate(e.observed, e.truth), 0) /
      GROUND_TRUTH.ocrErrors.length
    : 0

  // --- action recognition ---
  const concrete = result.events.filter((e) => e.action !== 'other').length
  const actionRecognitionCoherence = result.events.length ? concrete / result.events.length : 0
  let labelled = 0
  let correct = 0
  for (const ev of result.events) {
    const truth = GROUND_TRUTH.expectedActions[ev.frameId]
    if (!truth) continue
    labelled += 1
    if (ev.action === truth) correct += 1
  }
  const actionRecognitionAccuracy = labelled ? correct / labelled : 0

  // --- verbatim value fidelity ---
  const gt = new Set(GROUND_TRUTH.verbatimValues)
  const verifiedValues = new Set<string>()
  const allValues = new Set<string>()
  let unverifiedValueCount = 0
  for (const ev of result.events) {
    for (const value of Object.values(ev.dataParams)) {
      allValues.add(value)
      if (valueVerified(ev, value)) verifiedValues.add(value)
      else unverifiedValueCount += 1
    }
  }
  const verifiedHits = [...verifiedValues].filter((v) => gt.has(v)).length
  const verbatimValuePrecision = verifiedValues.size ? verifiedHits / verifiedValues.size : 0
  const coveredHits = [...gt].filter((v) => allValues.has(v)).length
  const verbatimValueCoverage = gt.size ? coveredHits / gt.size : 0

  return {
    metrics: {
      framesIn,
      keyframesKept,
      frameBudgetSavings,
      windows: result.windows.length,
      events: result.events.length,
      activities: result.activities.length,
      sops: result.sops.length,
      ocrErrorRate,
      actionRecognitionCoherence,
      actionRecognitionAccuracy,
      verbatimValuePrecision,
      verbatimValueCoverage,
      unverifiedValueCount
    },
    result
  }
}

// Fixed timestamp so the harness is fully deterministic (no wall-clock in metrics).
const T_FIXED = 1_700_000_100_000
