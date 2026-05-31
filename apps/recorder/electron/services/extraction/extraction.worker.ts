import { parentPort, workerData } from 'node:worker_threads'
import { TesseractEngine } from './TesseractEngine'
import type { OcrBlock } from '../../../shared/types'

/**
 * OCR worker thread. Keeps tesseract.js entirely off the Electron main thread so the
 * IPC/UI loop never blocks. Frames are processed strictly one at a time (tesseract's
 * own worker is single-threaded); messages queue behind a promise chain.
 */

export interface OcrRequest {
  frameId: string
  imagePath: string
}
export type OcrResponse =
  | { frameId: string; blocks: OcrBlock[] }
  | { frameId: string; error: string }

interface WorkerInit {
  langPath?: string
  cachePath?: string
  language?: string
}

const init = (workerData ?? {}) as WorkerInit
const engine = new TesseractEngine({
  langPath: init.langPath,
  cachePath: init.cachePath,
  language: init.language
})

let initPromise: Promise<void> | null = null
let chain: Promise<void> = Promise.resolve()

function ensureInit(): Promise<void> {
  if (!initPromise) initPromise = engine.init()
  return initPromise
}

parentPort?.on('message', (msg: OcrRequest | { type: 'shutdown' }) => {
  if ('type' in msg && msg.type === 'shutdown') {
    chain = chain.then(() => engine.terminate())
    return
  }
  const req = msg as OcrRequest
  chain = chain.then(async () => {
    try {
      await ensureInit()
      const blocks = await engine.recognize(req.imagePath)
      parentPort?.postMessage({ frameId: req.frameId, blocks } satisfies OcrResponse)
    } catch (err) {
      parentPort?.postMessage({
        frameId: req.frameId,
        error: err instanceof Error ? err.message : String(err)
      } satisfies OcrResponse)
    }
  })
})
