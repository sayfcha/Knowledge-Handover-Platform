// Vendors the English OCR model so OCR runs fully offline (Phase-1 "no network" rule).
// Run via `npm run fetch:ocr-data`. Safe to re-run; skips if the file already exists.
import { existsSync, mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'resources', 'tessdata')
const outFile = join(outDir, 'eng.traineddata.gz')
const url = 'https://tessdata.projectnaptha.com/4.0.0/eng.traineddata.gz'

if (existsSync(outFile)) {
  console.log('OCR model already present:', outFile)
  process.exit(0)
}

mkdirSync(outDir, { recursive: true })
console.log('Downloading OCR model:', url)

const res = await fetch(url)
if (!res.ok) {
  console.error(`Download failed: HTTP ${res.status}`)
  process.exit(1)
}

const buf = Buffer.from(await res.arrayBuffer())
await writeFile(outFile, buf)
console.log(`Saved ${outFile} (${(buf.length / 1e6).toFixed(1)} MB)`)
