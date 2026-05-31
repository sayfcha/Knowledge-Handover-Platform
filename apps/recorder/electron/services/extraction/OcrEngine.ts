import type { OcrBlock } from '../../../shared/types'

export interface OcrEngineOptions {
  /** Local directory containing `<lang>.traineddata(.gz)`. If omitted, the engine may
   *  fall back to its default network source (avoided in Phase 1 once data is bundled). */
  langPath?: string
  /** Writable directory for the engine's runtime cache. */
  cachePath?: string
  /** Language code, e.g. "eng". */
  language?: string
}

/**
 * Abstraction over an OCR backend. tesseract.js is the Phase-1 implementation; this
 * interface exists so a faster native engine can be dropped in later without touching
 * the pipeline.
 */
export interface OcrEngine {
  init(): Promise<void>
  /** Run OCR on an image file path and return text blocks (line granularity). */
  recognize(imagePath: string): Promise<OcrBlock[]>
  terminate(): Promise<void>
}
