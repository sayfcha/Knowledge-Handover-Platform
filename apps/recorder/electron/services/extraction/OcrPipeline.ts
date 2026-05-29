import { EventEmitter } from 'node:events'
import { Worker } from 'node:worker_threads'
import type { FrameProduced } from '../CaptureService'
import type { OcrBlock } from '../../../shared/types'
import type { OcrRequest, OcrResponse } from './extraction.worker'

export interface OcrPipelineOptions {
  /** Absolute path to the built extraction.worker.js. */
  workerPath: string
  langPath?: string
  cachePath?: string
  language?: string
  /** Max frames buffered while OCR is busy before the oldest are dropped. */
  maxQueue?: number
}

export interface OcrResult {
  frame: FrameProduced
  blocks: OcrBlock[]
}

/**
 * Hosts the OCR worker thread and serializes frames through it with bounded
 * backpressure. If OCR can't keep up with capture, the oldest queued frames are
 * dropped (and reported) rather than letting memory grow without bound.
 */
export class OcrPipeline extends EventEmitter {
  private worker: Worker
  private readonly opts: OcrPipelineOptions
  private readonly maxQueue: number
  private readonly queue: FrameProduced[] = []
  private readonly pending = new Map<string, FrameProduced>()
  private busy = false
  private terminated = false

  constructor(opts: OcrPipelineOptions) {
    super()
    this.opts = opts
    this.maxQueue = opts.maxQueue ?? 8
    this.worker = this.spawn()
  }

  private spawn(): Worker {
    const worker = new Worker(this.opts.workerPath, {
      workerData: {
        langPath: this.opts.langPath,
        cachePath: this.opts.cachePath,
        language: this.opts.language
      }
    })
    worker.on('message', (msg: OcrResponse) => this.onMessage(msg))
    worker.on('error', (err) => this.emit('error', err.message))
    worker.on('exit', (code) => this.onExit(code))
    return worker
  }

  /** An uncaught worker crash must not stall the pipeline forever — recover and resume. */
  private onExit(code: number): void {
    if (this.terminated) return
    this.busy = false
    this.pending.clear() // the in-flight frame is lost (its PNG/row are already on disk)
    this.emit('error', `OCR worker exited unexpectedly (code ${code}); restarting`)
    this.worker = this.spawn()
    this.pump()
  }

  /** Number of frames waiting + in flight. */
  backlog(): number {
    return this.queue.length + (this.busy ? 1 : 0)
  }

  submit(frame: FrameProduced): void {
    if (this.queue.length >= this.maxQueue) {
      const dropped = this.queue.shift()
      if (dropped) this.emit('dropped', dropped)
    }
    this.queue.push(frame)
    this.pump()
  }

  private pump(): void {
    if (this.busy) return
    const frame = this.queue.shift()
    if (!frame) return
    this.busy = true
    this.pending.set(frame.id, frame)
    this.worker.postMessage({ frameId: frame.id, imagePath: frame.screenshotPath } satisfies OcrRequest)
  }

  private onMessage(msg: OcrResponse): void {
    const frame = this.pending.get(msg.frameId)
    this.pending.delete(msg.frameId)
    this.busy = false

    if (frame) {
      if ('error' in msg) {
        this.emit('error', `OCR failed for frame ${msg.frameId}: ${msg.error}`)
      } else {
        this.emit('result', { frame, blocks: msg.blocks } satisfies OcrResult)
      }
    }
    this.pump()
  }

  async terminate(): Promise<void> {
    this.terminated = true // suppress the respawn-on-exit recovery
    try {
      this.worker.postMessage({ type: 'shutdown' })
    } catch {
      // worker may already be gone
    }
    await this.worker.terminate()
  }
}
