import { app, BrowserWindow, desktopCapturer, ipcMain, screen, systemPreferences } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { IPC } from './ipc/channels'
import { Store } from './services/Store'
import { Settings } from './services/Settings'
import { CaptureService, type FrameProduced } from './services/CaptureService'
import { OcrPipeline, type OcrResult } from './services/extraction/OcrPipeline'
import { isActiveWindowAvailable } from './services/ActiveWindow'
import type {
  AnnotationInput,
  CaptureEvent,
  PermissionStatus,
  PipelineError,
  PipelineStats,
  ScreenAuth
} from '../shared/types'

let mainWindow: BrowserWindow | null = null

/** Fixed overlay width — only the height auto-fits (reading width back drifts on fractional DPI). */
const OVERLAY_WIDTH = 340
let store: Store
let settings: Settings
let capture: CaptureService
let ocr: OcrPipeline
let currentSessionId: string | null = null

const stats: PipelineStats = {
  state: 'idle',
  sessionId: null,
  framesCaptured: 0,
  framesSkipped: 0,
  ocrBlocksTotal: 0,
  ocrBacklog: 0,
  lastFrameId: null,
  lastEventAt: null
}

/* ----------------------------- paths ----------------------------- */

function dataDir(): string {
  return join(app.getPath('userData'), 'data')
}
function tessdataDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'tessdata')
    : join(app.getAppPath(), 'resources', 'tessdata')
}

/* --------------------------- helpers ----------------------------- */

function pushStats(): void {
  stats.ocrBacklog = ocr ? ocr.backlog() : 0
  mainWindow?.webContents.send(IPC.StatsUpdate, stats)
}

function sendError(scope: PipelineError['scope'], message: string): void {
  const err: PipelineError = { scope, message, at: Date.now() }
  mainWindow?.webContents.send(IPC.PipelineError, err)
}

/** Build and push a CaptureEvent to the overlay. Called once on capture (empty OCR) and
 *  again when OCR enrichment lands; the renderer keys on the latest event per frame. */
function emitCaptureEvent(frame: FrameProduced, ocrBlocks: CaptureEvent['ocrBlocks']): void {
  const event: CaptureEvent = {
    id: frame.id,
    sessionId: frame.sessionId,
    timestamp: frame.timestamp,
    screenshotPath: frame.screenshotPath,
    activeApp: frame.activeApp,
    activeWindowTitle: frame.activeWindowTitle,
    ocrBlocks
  }
  stats.lastEventAt = Date.now()
  mainWindow?.webContents.send(IPC.CaptureEvent, event)
}

function getPermissionStatus(): PermissionStatus {
  let screenAuth: ScreenAuth = 'granted'
  if (process.platform === 'darwin') {
    try {
      screenAuth = systemPreferences.getMediaAccessStatus('screen') as ScreenAuth
    } catch {
      screenAuth = 'unknown'
    }
  }
  return { screen: screenAuth, activeWindow: isActiveWindowAvailable() }
}

/* --------------------------- pipeline ---------------------------- */

function buildPipeline(): void {
  settings = new Settings()
  store = new Store(join(dataDir(), 'recorder.db'))

  capture = new CaptureService(store, settings, {
    fps: 1,
    framesDir: join(dataDir(), 'frames')
  })

  const ocrCacheDir = join(dataDir(), 'ocr-cache')
  mkdirSync(ocrCacheDir, { recursive: true }) // tesseract.js' node cache adapter doesn't mkdir
  ocr = new OcrPipeline({
    workerPath: join(__dirname, 'extraction.worker.js'),
    langPath: tessdataDir(),
    cachePath: ocrCacheDir,
    language: 'eng'
  })

  capture.on('frame', (frame: FrameProduced) => {
    stats.framesCaptured += 1
    stats.lastFrameId = frame.id
    // The pixel is the source of truth and is already persisted (PNG + DB row) by the time
    // this fires. Emit the CaptureEvent NOW so the pipeline is never gated on OCR latency;
    // OCR is a secondary, best-effort enrichment that arrives later (see ocr 'result').
    emitCaptureEvent(frame, [])
    ocr.submit(frame)
    pushStats()
  })
  capture.on('skip', () => {
    stats.framesSkipped += 1
    pushStats()
  })
  capture.on('error', (message: string) => sendError('capture', message))

  ocr.on('result', ({ frame, blocks }: OcrResult) => {
    // Secondary channel: persist OCR as low-trust verbatim evidence, then re-emit the
    // enriched event. Downstream is keyed by frame id, so this supersedes the empty-OCR
    // event sent on capture. If OCR was dropped under backpressure the frame still stands.
    try {
      store.insertOcrBlocks(frame.id, blocks)
      stats.ocrBlocksTotal += blocks.length
    } catch (err) {
      sendError('store', err instanceof Error ? err.message : String(err))
    }
    emitCaptureEvent(frame, blocks)
    pushStats()
  })
  ocr.on('dropped', () => {
    // Backpressure drop: the frame's PNG + DB row are already persisted (valid acquisition
    // data; OCR can be backfilled in Phase 2). It was already counted in framesCaptured, so
    // do NOT also count it as skipped — just refresh the backlog gauge.
    pushStats()
  })
  ocr.on('error', (message: string) => sendError('ocr', message))
}

/* ----------------------------- IPC ------------------------------- */

function registerIpc(): void {
  ipcMain.handle(IPC.ConsentGet, () => settings.getConsent())
  ipcMain.handle(IPC.ConsentSet, (_e, granted: boolean) => {
    const value = settings.setConsent(Boolean(granted))
    if (!value && capture.getState() !== 'idle') stopCapture()
    return value
  })

  ipcMain.handle(IPC.PermissionStatus, () => getPermissionStatus())
  ipcMain.handle(IPC.PermissionRequestScreen, async () => {
    // On macOS the screen-recording prompt is raised by the first getSources call.
    try {
      await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } })
    } catch {
      // ignored — status is read back below
    }
    return getPermissionStatus()
  })

  ipcMain.handle(IPC.CaptureStart, () => startCapture())
  ipcMain.handle(IPC.CapturePause, () => {
    capture.pause()
    stats.state = capture.getState()
    pushStats()
    return stats
  })
  ipcMain.handle(IPC.CaptureResume, () => {
    // Defense-in-depth: never resume capture without consent.
    if (!settings.getConsent()) {
      sendError('session', 'Resume blocked: consent has not been given.')
      return stats
    }
    capture.resume()
    stats.state = capture.getState()
    pushStats()
    return stats
  })
  ipcMain.handle(IPC.CaptureStop, () => stopCapture())
  ipcMain.handle(IPC.StatsGet, () => stats)

  ipcMain.handle(IPC.AnnotationSave, (_e, raw: unknown) => {
    // Renderer-supplied: validate/coerce at the trust boundary (TS types are erased).
    const input = raw as Partial<AnnotationInput> | null
    if (!input || typeof input.frameId !== 'string' || !store.frameExists(input.frameId)) {
      return { ok: false }
    }
    const clean: AnnotationInput = {
      frameId: input.frameId,
      note: typeof input.note === 'string' ? input.note : undefined,
      actionDescription:
        typeof input.actionDescription === 'string' ? input.actionDescription : undefined,
      tags: Array.isArray(input.tags)
        ? input.tags.filter((t): t is string => typeof t === 'string')
        : undefined
    }
    store.upsertAnnotation(clean)
    return { ok: true }
  })

  ipcMain.handle(IPC.ExclusionGet, () => settings.getExclusions())
  ipcMain.handle(IPC.ExclusionSet, (_e, apps: unknown) =>
    settings.setExclusions(
      Array.isArray(apps) ? apps.filter((a): a is string => typeof a === 'string') : []
    )
  )

  // The overlay reports its rendered card height so the frameless window hugs the content
  // (glassy card stays small by default, grows only when settings expand).
  ipcMain.handle(IPC.WindowResize, (_e, height: unknown) => {
    if (!mainWindow || typeof height !== 'number' || !Number.isFinite(height)) return
    const h = Math.min(900, Math.max(48, Math.ceil(height)))
    const [, curH] = mainWindow.getContentSize()
    if (h === curH) return // no-op guard — avoids resize churn
    mainWindow.setContentSize(OVERLAY_WIDTH, h) // width pinned, never read back
  })
}

function startCapture(): PipelineStats {
  if (!settings.getConsent()) {
    sendError('session', 'Capture blocked: consent has not been given.')
    return stats
  }
  if (capture.getState() === 'running') return stats
  if (capture.getState() === 'paused') {
    capture.resume()
    stats.state = capture.getState()
    pushStats()
    return stats
  }
  // Brand-new session: zero the per-session counters so they don't leak across sessions.
  stats.framesCaptured = 0
  stats.framesSkipped = 0
  stats.ocrBlocksTotal = 0
  stats.ocrBacklog = 0
  stats.lastFrameId = null
  stats.lastEventAt = null
  currentSessionId = store.createSession({
    os: `${process.platform} ${process.arch}`,
    deviceLabel: app.getPath('home').split(/[\\/]/).pop() ?? 'device'
  })
  stats.sessionId = currentSessionId
  capture.start(currentSessionId)
  stats.state = capture.getState()
  pushStats()
  return stats
}

function stopCapture(): PipelineStats {
  capture.stop()
  if (currentSessionId) {
    store.endSession(currentSessionId)
    currentSessionId = null
  }
  stats.state = capture.getState()
  stats.sessionId = null
  pushStats()
  return stats
}

/* ---------------------------- window ----------------------------- */

function createWindow(): void {
  const primary = screen.getPrimaryDisplay()
  const { workArea } = primary
  const width = OVERLAY_WIDTH
  const height = 170 // initial; the renderer reports its real height and main hugs it.

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: OVERLAY_WIDTH,
    maxWidth: OVERLAY_WIDTH,
    minHeight: 48,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + 24,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  // Lock the window down: deny popups and block any navigation away from the app shell.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    const allowed = devUrl ? url.startsWith(devUrl) : url.startsWith('file://')
    if (!allowed) event.preventDefault()
  })

  mainWindow.setAlwaysOnTop(true, 'screen-saver')

  mainWindow.on('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/* --------------------------- lifecycle --------------------------- */

let isQuitting = false

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.relay.recorder')
    app.on('browser-window-created', (_e, window) => optimizer.watchWindowShortcuts(window))

    buildPipeline()
    registerIpc()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', (event) => {
    if (isQuitting) return
    // Defer the quit until the OCR worker is cleanly torn down, then quit for real.
    event.preventDefault()
    isQuitting = true
    void (async () => {
      try {
        capture?.stop()
        if (currentSessionId) store?.endSession(currentSessionId)
        await ocr?.terminate()
        store?.close()
      } catch {
        // best-effort cleanup
      } finally {
        app.quit()
      }
    })()
  })
}
