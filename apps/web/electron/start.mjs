// Launches the built overlay (dist) in Electron.
// - Resolves Electron's real binary from the npm package (don't rely on it being on PATH).
// - Strips ELECTRON_RUN_AS_NODE, which some sandboxes/CI set to "1" — that flag silently
//   turns the Electron binary into plain Node, so the GUI never opens.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import process from 'node:process'

const require = createRequire(import.meta.url)
const electronPath = require('electron') // the package's default export is the exe path

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
// Solid is the default (guaranteed visible). `--transparent` opts into the see-through
// desktop look; `--solid` is accepted too but is already the default.
if (process.argv.includes('--transparent')) env.RELAY_TRANSPARENT = '1'
if (process.argv.includes('--solid')) env.RELAY_SOLID = '1'

const child = spawn(electronPath, ['electron/main.cjs'], { stdio: 'inherit', env })
child.on('exit', (code) => process.exit(code ?? 0))
