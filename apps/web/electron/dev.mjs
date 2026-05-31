// One-shot dev launcher for the native overlay: starts the Vite dev server, waits for
// the port, then launches Electron pointed at it (RELAY_DEV=1).
// Binaries are resolved explicitly (electron package export + local .bin) so this works
// regardless of whether node_modules/.bin is on PATH.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import net from 'node:net'
import path from 'node:path'
import process from 'node:process'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const viteBin = path.join('node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite')

const PORT = 5173

const vite = spawn(viteBin, ['--port', String(PORT), '--strictPort'], {
  stdio: 'inherit',
  shell: process.platform === 'win32', // .cmd needs a shell on Windows
  env: { ...process.env },
})

let launched = false
function launchElectron() {
  if (launched) return
  launched = true
  // Strip ELECTRON_RUN_AS_NODE (some sandboxes set it), which would suppress the GUI.
  const env = { ...process.env, RELAY_DEV: '1' }
  delete env.ELECTRON_RUN_AS_NODE
  const electron = spawn(electronPath, ['electron/main.cjs'], { stdio: 'inherit', env })
  electron.on('exit', (code) => {
    vite.kill()
    process.exit(code ?? 0)
  })
}

function waitForPort() {
  const socket = net.connect(PORT, '127.0.0.1')
  socket.on('connect', () => {
    socket.destroy()
    launchElectron()
  })
  socket.on('error', () => {
    socket.destroy()
    setTimeout(waitForPort, 400)
  })
}
waitForPort()

process.on('SIGINT', () => {
  vite.kill()
  process.exit(0)
})
