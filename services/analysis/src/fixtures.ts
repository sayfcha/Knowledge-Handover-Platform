/**
 * A synthetic capture session for the validation harness: a private-banking payment being
 * entered and confirmed in a fictional "Avaloq" workstation. It deliberately includes the
 * things that stress the design:
 *   - a form that ACCUMULATES values (so action inference must use frame deltas — M1);
 *   - one OCR MISREAD (IBAN: letter O for zero) so OCR error rate + verbatim precision are
 *     non-zero and motivate native OCR / higher resolution (M6);
 *   - duplicate frames (identical dHash) so dedup / frame-budget savings are measurable (M4);
 *   - a final "Confirm?" dialog that no longer shows the amount, so the model's carried-over
 *     value is correctly flagged UNVERIFIED against that frame's OCR (M3).
 *
 * Ground truth is carried alongside so the harness can score against reality.
 */
import type { FrameRecord, OcrBlock, ActionKind } from './schemas'

export const SAMPLE_SESSION_ID = 'sample-session'

const T0 = 1_700_000_000_000
const APP = 'Avaloq'

// dHashes chosen so consecutive DISTINCT frames differ by ≥32 bits (never falsely deduped),
// while a duplicate frame reuses its predecessor's hash exactly (Hamming 0 → dropped).
const A = '12297829382473034410' // 0xAAAAAAAAAAAAAAAA
const B = '6148914691236517205' //  0x5555555555555555
const ONES = '18446744073709551615' // all 64 bits set
const ZERO = '0'

function ocr(text: string, confidence: number, bbox: [number, number, number, number]): OcrBlock {
  return { text, bbox, confidence }
}

interface FixtureSpec {
  id: string
  tMs: number
  window: string
  dhash: string
  blocks: OcrBlock[]
}

const SPECS: FixtureSpec[] = [
  {
    id: 'f1',
    tMs: 0,
    window: 'Payment entry',
    dhash: A,
    blocks: [ocr('New Payment', 95, [40, 20, 200, 24]), ocr('Amount:', 90, [40, 80, 90, 20]), ocr('Beneficiary IBAN:', 90, [40, 140, 160, 20])]
  },
  {
    id: 'f2',
    tMs: 2000,
    window: 'Payment entry',
    dhash: B,
    blocks: [ocr('Amount:', 90, [40, 80, 90, 20]), ocr('1,200.00', 92, [140, 80, 90, 20])]
  },
  {
    id: 'f3',
    tMs: 4000,
    window: 'Payment entry',
    dhash: ONES,
    blocks: [
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Beneficiary IBAN:', 90, [40, 140, 160, 20]),
      // OCR MISREAD: letter O instead of zero (truth in GROUND_TRUTH below).
      ocr('CH93 OO76 2011 6238 5295 7', 71, [220, 140, 260, 20])
    ]
  },
  {
    id: 'f4',
    tMs: 6000,
    window: 'Payment entry',
    dhash: ZERO,
    blocks: [
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Beneficiary IBAN:', 90, [40, 140, 160, 20]),
      ocr('CH93 OO76 2011 6238 5295 7', 71, [220, 140, 260, 20]),
      ocr('Value date:', 90, [40, 200, 110, 20]),
      ocr('30.05.2026', 93, [160, 200, 110, 20])
    ]
  },
  {
    id: 'f5',
    tMs: 8000,
    window: 'Payment entry',
    dhash: A,
    blocks: [
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Beneficiary IBAN:', 90, [40, 140, 160, 20]),
      ocr('CH93 OO76 2011 6238 5295 7', 71, [220, 140, 260, 20]),
      ocr('Value date:', 90, [40, 200, 110, 20]),
      ocr('30.05.2026', 93, [160, 200, 110, 20])
    ]
  },
  // duplicate of f5 — identical dHash, must be deduped.
  {
    id: 'f5b',
    tMs: 9000,
    window: 'Payment entry',
    dhash: A,
    blocks: [
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Value date:', 90, [40, 200, 110, 20]),
      ocr('30.05.2026', 93, [160, 200, 110, 20])
    ]
  },
  {
    id: 'f6',
    tMs: 11000,
    window: 'Payment entry',
    dhash: B,
    blocks: [
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('30.05.2026', 93, [160, 200, 110, 20]),
      ocr('Submit', 96, [400, 320, 90, 30])
    ]
  },
  {
    id: 'f7',
    tMs: 13000,
    window: 'Confirmation',
    dhash: ONES,
    blocks: [
      ocr('Payment Confirmation', 95, [40, 20, 260, 24]),
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Reference:', 90, [40, 120, 100, 20]),
      ocr('PAY-88231', 94, [150, 120, 120, 20])
    ]
  },
  {
    id: 'f8',
    tMs: 15000,
    window: 'Confirmation',
    dhash: ZERO,
    blocks: [
      ocr('Payment Confirmation', 95, [40, 20, 260, 24]),
      ocr('Amount:', 90, [40, 80, 90, 20]),
      ocr('1,200.00', 92, [140, 80, 90, 20]),
      ocr('Reference:', 90, [40, 120, 100, 20]),
      ocr('PAY-88231', 94, [150, 120, 120, 20]),
      ocr('Status: Pending', 88, [40, 160, 160, 20])
    ]
  },
  // duplicate of f8 — must be deduped.
  {
    id: 'f8b',
    tMs: 16000,
    window: 'Confirmation',
    dhash: ZERO,
    blocks: [
      ocr('Payment Confirmation', 95, [40, 20, 260, 24]),
      ocr('Status: Pending', 88, [40, 160, 160, 20])
    ]
  },
  // Final confirm dialog — note the amount is NOT shown here.
  {
    id: 'f9',
    tMs: 17000,
    window: 'Confirmation',
    dhash: A,
    blocks: [
      ocr('Confirm Payment?', 95, [120, 120, 220, 24]),
      ocr('Confirm', 96, [140, 200, 90, 30]),
      ocr('Cancel', 96, [260, 200, 90, 30])
    ]
  }
]

export function sampleFrames(): FrameRecord[] {
  return SPECS.map((s) => ({
    id: s.id,
    sessionId: SAMPLE_SESSION_ID,
    timestamp: T0 + s.tMs,
    screenshotPath: `/sample/${s.id}.png`,
    activeApp: APP,
    activeWindowTitle: s.window,
    dhash: s.dhash,
    ocrBlocks: s.blocks
  }))
}

export interface GroundTruth {
  /** canonical correct verbatim values that the pipeline SHOULD capture. */
  verbatimValues: string[]
  /** OCR blocks that were misread, with the correct text — for the OCR error-rate metric. */
  ocrErrors: Array<{ observed: string; truth: string }>
  /** human-labelled action per frame id — for action-recognition accuracy. */
  expectedActions: Record<string, ActionKind>
}

export const GROUND_TRUTH: GroundTruth = {
  verbatimValues: ['1,200.00', 'CH93 0076 2011 6238 5295 7', '30.05.2026', 'PAY-88231'],
  ocrErrors: [{ observed: 'CH93 OO76 2011 6238 5295 7', truth: 'CH93 0076 2011 6238 5295 7' }],
  expectedActions: {
    f1: 'read',
    f2: 'type',
    f3: 'type',
    f4: 'type',
    f5: 'read',
    f6: 'submit',
    f7: 'navigate',
    f8: 'read',
    f9: 'submit'
  }
}
