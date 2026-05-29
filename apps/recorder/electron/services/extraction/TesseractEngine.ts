import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createWorker, OEM, type Worker } from 'tesseract.js'
import type { OcrBlock } from '../../../shared/types'
import type { OcrEngine, OcrEngineOptions } from './OcrEngine'

/** Minimal shapes for the parts of the tesseract.js result we read. */
interface TessBBox {
  x0: number
  y0: number
  x1: number
  y1: number
}
interface TessLine {
  text?: string
  bbox?: Partial<TessBBox>
  confidence?: number
}
interface TessParagraph {
  lines?: TessLine[]
}
interface TessBlock {
  paragraphs?: TessParagraph[]
  lines?: TessLine[]
}
interface TessData {
  blocks?: TessBlock[] | null
  lines?: TessLine[]
}

export class TesseractEngine implements OcrEngine {
  private worker: Worker | null = null
  private readonly language: string
  private readonly cachePath: string
  private readonly langDir: string | null

  constructor(opts: OcrEngineOptions = {}) {
    this.language = opts.language ?? 'eng'
    this.cachePath = opts.cachePath ?? join(tmpdir(), 'relay-recorder-ocr-cache')
    this.langDir = opts.langPath ?? null
  }

  async init(): Promise<void> {
    if (this.worker) return
    // Phase 1 is offline: always load the model from the bundled local dir, never the CDN.
    // We point langPath at the local dir unconditionally (so tesseract.js can't fall back to
    // its default network source) and fail loudly if the model isn't there.
    if (!this.langDir) {
      throw new Error('OCR langPath not configured; refusing to fetch the model over the network.')
    }
    const modelFile = join(this.langDir, `${this.language}.traineddata.gz`)
    if (!existsSync(modelFile)) {
      throw new Error(
        `OCR model missing at ${modelFile}. Run "npm run fetch:ocr-data" so it is bundled for offline OCR.`
      )
    }
    this.worker = await createWorker(this.language, OEM.LSTM_ONLY, {
      cachePath: this.cachePath,
      langPath: this.langDir,
      gzip: true
    })
  }

  async recognize(imagePath: string): Promise<OcrBlock[]> {
    if (!this.worker) await this.init()
    const result = await this.worker!.recognize(imagePath, {}, { blocks: true })
    return extractBlocks(result.data as unknown as TessData)
  }

  async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate()
      this.worker = null
    }
  }
}

/** Flatten tesseract's hierarchical result into line-level OcrBlocks. */
function extractBlocks(data: TessData): OcrBlock[] {
  const out: OcrBlock[] = []

  const pushLine = (line: TessLine): void => {
    const text = (line.text ?? '').trim()
    if (!text) return
    const bb = line.bbox ?? {}
    const x0 = bb.x0 ?? 0
    const y0 = bb.y0 ?? 0
    const x1 = bb.x1 ?? 0
    const y1 = bb.y1 ?? 0
    out.push({
      text,
      bbox: [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)],
      confidence: typeof line.confidence === 'number' ? line.confidence : 0
    })
  }

  if (Array.isArray(data.blocks)) {
    for (const block of data.blocks) {
      if (block.paragraphs?.length) {
        for (const p of block.paragraphs) for (const l of p.lines ?? []) pushLine(l)
      } else if (Array.isArray(block.lines)) {
        for (const l of block.lines) pushLine(l)
      }
    }
  }
  if (out.length === 0 && Array.isArray(data.lines)) {
    for (const l of data.lines) pushLine(l)
  }
  return out
}
