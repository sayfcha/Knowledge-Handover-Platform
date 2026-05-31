/**
 * Pivot data contract — shared verbatim between the Electron main process, the OCR
 * worker, and the React renderer. Phase 2 (the AI exploitation layer) consumes these
 * exact shapes, which is what keeps it decoupled from the acquisition pipeline.
 */

/** A single block of OCR-extracted text with its position on the captured frame. */
export interface OcrBlock {
  text: string
  /** [x, y, width, height] in captured-frame pixels. */
  bbox: [number, number, number, number]
  /** 0–100 confidence reported by the OCR engine. */
  confidence: number
}

/** Manual context entered by the user for a given frame. */
export interface Annotation {
  note?: string
  tags?: string[]
  actionDescription?: string
}

/** The unit emitted by the acquisition pipeline for every retained frame. */
export interface CaptureEvent {
  id: string
  sessionId: string
  /** epoch ms */
  timestamp: number
  /** absolute path of the frame file on disk */
  screenshotPath: string
  /** foreground app name, if resolvable */
  activeApp?: string
  activeWindowTitle?: string
  ocrBlocks: OcrBlock[]
  /** manual context, attached later when the user annotates this frame */
  annotation?: Annotation
}

/* ------------------------------------------------------------------ */
/* Runtime / control-plane types (main <-> renderer)                   */
/* ------------------------------------------------------------------ */

export type CaptureState = 'idle' | 'running' | 'paused'

/** Live pipeline status pushed to the overlay. */
export interface PipelineStats {
  state: CaptureState
  sessionId: string | null
  framesCaptured: number
  framesSkipped: number
  ocrBlocksTotal: number
  ocrBacklog: number
  lastFrameId: string | null
  lastEventAt: number | null
}

/** macOS screen-recording authorization (always 'granted' off macOS). */
export type ScreenAuth = 'granted' | 'denied' | 'restricted' | 'not-determined' | 'unknown'

export interface PermissionStatus {
  screen: ScreenAuth
  /** Whether the OS will even let us read foreground-window metadata. */
  activeWindow: boolean
}

/** Payload sent by the renderer to persist an annotation against a frame. */
export interface AnnotationInput {
  frameId: string
  note?: string
  tags?: string[]
  actionDescription?: string
}

export interface PipelineError {
  scope: 'capture' | 'ocr' | 'store' | 'session'
  message: string
  at: number
}

/* ------------------------------------------------------------------ */
/* The surface exposed on window.api by the preload bridge.            */
/* ------------------------------------------------------------------ */

export interface RecorderApi {
  // consent gate
  getConsent: () => Promise<boolean>
  setConsent: (granted: boolean) => Promise<boolean>

  // permissions
  getPermissionStatus: () => Promise<PermissionStatus>
  /** Triggers the OS screen-recording prompt (macOS); resolves to the new status. */
  requestScreenAccess: () => Promise<PermissionStatus>

  // capture control
  startCapture: () => Promise<PipelineStats>
  pauseCapture: () => Promise<PipelineStats>
  resumeCapture: () => Promise<PipelineStats>
  stopCapture: () => Promise<PipelineStats>
  getStats: () => Promise<PipelineStats>

  // annotation
  saveAnnotation: (input: AnnotationInput) => Promise<{ ok: boolean }>

  // sensitive-app exclusion list
  getExclusions: () => Promise<string[]>
  setExclusions: (apps: string[]) => Promise<string[]>

  /** Ask main to resize the overlay window's content height to hug the card. */
  resizeHeight: (height: number) => Promise<void>

  // push subscriptions (return an unsubscribe fn)
  onCaptureEvent: (cb: (event: CaptureEvent) => void) => () => void
  onStats: (cb: (stats: PipelineStats) => void) => () => void
  onError: (cb: (error: PipelineError) => void) => () => void
}
