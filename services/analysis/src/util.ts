/** Shared text-matching + verification helpers, used by both the pipeline and the harness
 *  so "is this value verified?" means exactly the same thing in measurement as in production. */
import type { EventDescription } from './schemas'

export function norm(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase()
}

export function digitsOnly(s: string): string {
  return s.replace(/\D/g, '')
}

/** Does an OCR block plausibly contain `value`? Tolerant of whitespace and case, with a
 *  digit-sequence fallback so "1 200.00" matches "1,200.00". */
export function ocrMatches(ocrText: string, value: string): boolean {
  const nb = norm(ocrText)
  const nv = norm(value)
  if (nv.length >= 2 && nb.includes(nv)) return true
  const dv = digitsOnly(value)
  if (dv.length >= 3 && digitsOnly(ocrText).includes(dv)) return true
  return false
}

/** A value is verified iff some VERIFIED OCR evidence ref on the event backs it (M3). */
export function valueVerified(ev: EventDescription, value: string): boolean {
  return ev.evidence.some((e) => e.verified && ocrMatches(e.text, value))
}

/** Classic edit distance, for the OCR character-error-rate metric. */
export function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  let curr = new Array<number>(n + 1).fill(0)
  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost)
    }
    ;[prev, curr] = [curr, prev]
  }
  return prev[n]!
}

/** Character error rate of an observed string against the truth (0 = perfect). */
export function characterErrorRate(observed: string, truth: string): number {
  if (truth.length === 0) return observed.length === 0 ? 0 : 1
  return levenshtein(observed, truth) / truth.length
}
