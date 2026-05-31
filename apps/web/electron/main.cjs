// Relay — native floating-pill overlay (Electron main process).
// Frameless · transparent · always-on-top, so Relay floats over the *real* desktop
// (Excel, Teams, Outlook…) instead of living in a browser tab. The renderer is the
// exact same apps/web bundle; preload injects `window.relayOverlay`, which main.tsx
// uses to swap the web shell for the compact OverlayApp.
const { app, BrowserWindow, ipcMain, screen } = require('electron')
const path = require('node:path')

const DEV = process.env.RELAY_DEV === '1'
// Default to a SOLID (non-transparent) window — transparent frameless windows render
// *invisibly* on many Windows GPUs (the window exists with the right title/size but
// paints nothing). Opt into the see-through desktop look with RELAY_TRANSPARENT=1
// (and RELAY_SOLID=1 forces solid back on, taking precedence).
const SOLID = process.env.RELAY_SOLID === '1' || process.env.RELAY_TRANSPARENT !== '1'
const EXPANDED = { width: 440, height: 620 }

// Hardware acceleration is what breaks transparent compositing, so disable it only when
// we actually want transparency. Must run before app 'ready'.
if (!SOLID) app.disableHardwareAcceleration()

let win = null

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay()

  win = new BrowserWindow({
    width: EXPANDED.width,
    height: EXPANDED.height,
    // Park it in the top-right corner of the work area, like a real assistant overlay.
    x: workArea.x + workArea.width - EXPANDED.width - 24,
    y: workArea.y + 24,
    // Show immediately. Deferring to 'ready-to-show' is unreliable for transparent
    // windows on Windows — the event can fail to fire, leaving an invisible window.
    show: true,
    frame: false,
    transparent: !SOLID,
    backgroundColor: SOLID ? '#0d1014' : '#00000000',
    resizable: false,
    hasShadow: SOLID, // in solid mode let the OS draw the shadow; CSS handles it otherwise.
    alwaysOnTop: true,
    skipTaskbar: false,
    fullscreenable: false,
    maximizable: false,
    minimizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  // Float above virtually everything, on every workspace / full-screen app.
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Belt-and-suspenders: also show + focus on ready, and surface any load failure
  // (e.g. missing dist) instead of leaving a blank/invisible window.
  win.once('ready-to-show', () => {
    win.show()
    win.focus()
  })
  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error(`[relay] failed to load ${url}: ${desc} (${code})`)
  })
  win.on('closed', () => {
    win = null
  })

  if (DEV) {
    win.loadURL('http://localhost:5173/')
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  // Guarantee visibility: full opacity, centered on the primary display, raised + focused.
  // (A transparent/off-screen/zero-opacity window can exist with a valid title yet never
  // appear; this normalizes all three.)
  win.setOpacity(1)
  win.center()
  win.show()
  win.moveTop()
  win.focus()

  // Diagnostics: dump display + window geometry next to the app so we can see if the
  // window is being placed off the visible area.
  try {
    const fs = require('node:fs')
    const d = screen.getPrimaryDisplay()
    const info = {
      workArea: d.workArea,
      bounds: d.bounds,
      scaleFactor: d.scaleFactor,
      winBounds: win.getBounds(),
      isVisible: win.isVisible(),
      isMinimized: win.isMinimized(),
      opacity: win.getOpacity(),
    }
    fs.writeFileSync(path.join(__dirname, '..', 'overlay-diag.json'), JSON.stringify(info, null, 2))
  } catch {
    /* best effort */
  }
}

// Renderer asks to grow/shrink between the full panel and the collapsed pill.
// We keep the top-right corner anchored so the pill stays put under the cursor.
ipcMain.on('overlay:setSize', (_e, payload) => {
  if (!win) return
  const w = Math.round((payload && payload.w) || EXPANDED.width)
  const h = Math.round((payload && payload.h) || EXPANDED.height)
  const [x, y] = win.getPosition()
  const [curW] = win.getSize()
  const right = x + curW
  win.setResizable(true)
  win.setSize(w, h)
  win.setResizable(false)
  win.setPosition(right - w, y)
})

ipcMain.on('overlay:minimize', () => {
  if (win) win.minimize()
})

ipcMain.on('overlay:close', () => {
  if (win) win.close()
})

// Single-instance: a second `npm run overlay` should focus the existing pill, never
// open a duplicate (empty) window stacked on top of the real one.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
