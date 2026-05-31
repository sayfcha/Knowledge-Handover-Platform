import { EventEmitter } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { desktopCapturer, screen, type NativeImage } from 'electron'
import type { CaptureState } from '../../shared/types'
import type { Store } from './Store'
import type { Settings } from './Settings'
import { getActiveWindow, getOpenWindowLabels } from './ActiveWindow'

/** Meta for a frame that was retained (passed the diff + privacy filters). */
export interface FrameProduced {
  id: string
  sessionId: string
  timestamp: number
  screenshotPath: string
  activeApp?: string
  activeWindowTitle?: string
  /** The 64-bit dHash (decimal string) this frame was selected on — persisted so Phase-2
   *  windowing can dedup without re-decoding the PNG. dHash stays a SELECTOR only. */
  dhash: string
}

export type SkipReason = 'unchanged' | 'excluded' | 'no-source'

export interface CaptureOptions {
  /** Target capture cadence; defaults to ~1 fps. */
  fps?: number
  /** Hamming-distance threshold on the 64-bit dHash above which a frame counts as "changed". */
  diffThreshold?: number
  /** Cap on the longest captured side (px) to bound memory/CPU; keeps text legible. */
  maxDimension?: number
  framesDir: string
}

export interface CaptureServiceEvents {
  frame: (frame: FrameProduced) => void
  skip: (reason: SkipReason) => void
  error: (message: string) => void
}

export class CaptureService extends EventEmitter {
  private readonly store: Store
  private readonly settings: Settings
  private readonly framesDir: string
  private readonly intervalMs: number
  private readonly diffThreshold: number
  private readonly maxDimension: number

  private state: CaptureState = 'idle'
  private sessionId: string | null = null
  private timer: NodeJS.Timeout | null = null
  private capturing = false
  private prevHash: bigint | null = null

  constructor(store: Store, settings: Settings, opts: CaptureOptions) {
    super()
    this.store = store
    this.settings = settings
    this.framesDir = opts.framesDir
    this.intervalMs = Math.max(200, Math.round(1000 / (opts.fps ?? 1)))
    this.diffThreshold = opts.diffThreshold ?? 4
    this.maxDimension = opts.maxDimension ?? 2560
  }

  getState(): CaptureState {
    return this.state
  }

  start(sessionId: string): void {
    this.sessionId = sessionId
    this.prevHash = null
    this.state = 'running'
    this.schedule()
  }

  pause(): void {
    if (this.state !== 'running') return
    this.state = 'paused'
    this.clear()
  }

  resume(): void {
    if (this.state !== 'paused') return
    this.state = 'running'
    this.schedule()
  }

  stop(): void {
    this.state = 'idle'
    this.sessionId = null
    this.prevHash = null
    this.clear()
  }

  private schedule(): void {
    this.clear()
    this.timer = setInterval(() => {
      void this.tick()
    }, this.intervalMs)
    // Run an immediate first capture so the user sees activity at once.
    void this.tick()
  }

  private clear(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  /** True if the capture run we started this tick for is still the live one. */
  private isLive(sessionId: string): boolean {
    return this.state === 'running' && this.sessionId === sessionId
  }

  private async tick(): Promise<void> {
    if (this.state !== 'running' || this.capturing || !this.sessionId) return
    this.capturing = true
    const sessionId = this.sessionId
    try {
      const thumb = await this.grabPrimaryScreen()
      // pause()/stop()/consent-revocation may have fired during the await — bail before
      // touching disk/DB so we never persist a frame after capture was halted.
      if (!this.isLive(sessionId)) return
      if (!thumb || thumb.isEmpty()) {
        this.emit('skip', 'no-source')
        return
      }

      const hash = this.dHash(thumb)
      if (this.prevHash !== null && hammingDistance(hash, this.prevHash) <= this.diffThreshold) {
        this.emit('skip', 'unchanged')
        return
      }

      // Resolve foreground + all open windows so exclusions cover any VISIBLE sensitive app,
      // not just the focused one (we capture the whole primary display).
      const [win, openLabels] = await Promise.all([getActiveWindow(), getOpenWindowLabels()])
      if (!this.isLive(sessionId)) return
      const excluded =
        this.settings.isExcluded(win.app, win.title) ||
        openLabels.some((label) => this.settings.isExcludedText(label))
      if (excluded) {
        // Do NOT advance prevHash for an excluded (sensitive) frame, so the diff baseline
        // stays the last RETAINED frame and the next allowed frame is evaluated fresh.
        this.emit('skip', 'excluded')
        return
      }

      const id = randomUUID()
      const timestamp = Date.now()
      const sessionDir = join(this.framesDir, sessionId)
      mkdirSync(sessionDir, { recursive: true })
      const screenshotPath = join(sessionDir, `${id}.png`)
      writeFileSync(screenshotPath, thumb.toPNG())

      const frame: FrameProduced = {
        id,
        sessionId,
        timestamp,
        screenshotPath,
        activeApp: win.app,
        activeWindowTitle: win.title,
        dhash: hash.toString()
      }
      this.store.insertFrame({
        id: frame.id,
        sessionId: frame.sessionId,
        timestamp: frame.timestamp,
        screenshotPath: frame.screenshotPath,
        activeApp: frame.activeApp,
        activeWindowTitle: frame.activeWindowTitle,
        dhash: frame.dhash
      })

      this.prevHash = hash
      this.emit('frame', frame)
    } catch (err) {
      this.emit('error', err instanceof Error ? err.message : String(err))
    } finally {
      this.capturing = false
    }
  }

  private async grabPrimaryScreen(): Promise<NativeImage | null> {
    const display = screen.getPrimaryDisplay()
    const scale = display.scaleFactor || 1
    let width = Math.round(display.size.width * scale)
    let height = Math.round(display.size.height * scale)
    const longest = Math.max(width, height)
    if (longest > this.maxDimension) {
      const ratio = this.maxDimension / longest
      width = Math.round(width * ratio)
      height = Math.round(height * ratio)
    }

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height }
    })
    if (sources.length === 0) return null

    // Prefer the source whose display id matches the primary display.
    const primaryId = String(display.id)
    const match = sources.find((s) => s.display_id === primaryId)
    return (match ?? sources[0]).thumbnail
  }

  /** 64-bit difference hash over a 9x8 grayscale downscale of the frame. */
  private dHash(image: NativeImage): bigint {
    const small = image.resize({ width: 9, height: 8, quality: 'better' })
    const { width, height } = small.getSize()
    const buf = small.toBitmap() // BGRA, row-major
    const gray = (x: number, y: number): number => {
      const i = (y * width + x) * 4
      const b = buf[i]
      const g = buf[i + 1]
      const r = buf[i + 2]
      return 0.299 * r + 0.587 * g + 0.114 * b
    }
    let hash = 0n
    const cols = Math.min(8, width - 1)
    const rows = Math.min(8, height)
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        hash <<= 1n
        if (gray(x, y) > gray(x + 1, y)) hash |= 1n
      }
    }
    return hash
  }
}

function hammingDistance(a: bigint, b: bigint): number {
  let x = a ^ b
  let count = 0
  while (x > 0n) {
    count += Number(x & 1n)
    x >>= 1n
  }
  return count
}
