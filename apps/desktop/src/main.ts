import { serve } from '@hono/node-server'
import { config as loadEnv } from 'dotenv'
import { exec } from 'node:child_process'
import path from 'node:path'
import { app, MODEL, keyConfigured } from '../../api/src/app'
import { WEB_HTML } from './web.generated'

// Load the key from a .env sitting next to the .exe, then fall back to CWD / env.
loadEnv({ path: path.join(path.dirname(process.execPath), '.env') })
loadEnv()

const BASE_PORT = Number(process.env.PORT || 8787)

// Serve the embedded single-file web app for any non-API route.
app.get('*', (c) => c.html(WEB_HTML))

function openBrowser(url: string) {
  const cmd =
    process.platform === 'win32'
      ? `start "" "${url}"`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`
  exec(cmd, () => {})
}

// Keep the console window open so errors are readable on a double-click.
function holdOpen() {
  console.log('\n  Press Ctrl+C to close this window.')
  process.stdin.resume()
}

// Try the preferred port; if it's taken, walk up until we find a free one.
function start(port: number, attemptsLeft: number) {
  const server = serve({ fetch: app.fetch, port }, (info) => {
    const url = `http://localhost:${info.port}`
    console.log('\n  Relay is running.')
    console.log(`  →  ${url}`)
    console.log(
      `  model: ${MODEL}   |   AI key: ${keyConfigured() ? 'configured' : 'not set (deterministic mode)'}`,
    )
    console.log('  (Close this window to quit.)\n')
    openBrowser(url)
  })

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.log(`  Port ${port} is busy — trying ${port + 1}…`)
      start(port + 1, attemptsLeft - 1)
    } else {
      console.error(`\n  Could not start Relay: ${err.message}`)
      holdOpen()
    }
  })
}

start(BASE_PORT, 12)
