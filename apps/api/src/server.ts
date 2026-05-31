import 'dotenv/config'
import { serve } from '@hono/node-server'
import { app, MODEL, PORT, keyConfigured } from './app'

// Dev entry: run the shared Hono app on Node. (The desktop .exe build reuses
// `app` directly and adds static-file serving — see apps/desktop.)
serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`\n  Relay API  →  http://localhost:${info.port}`)
  console.log(`  model      →  ${MODEL}`)
  console.log(
    `  key        →  ${keyConfigured() ? 'configured ✓' : 'MISSING — create apps/api/.env (see .env.example)'}\n`,
  )
})
