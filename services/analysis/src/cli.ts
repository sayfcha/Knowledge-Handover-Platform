/**
 * services/analysis CLI.
 *
 *   tsx src/cli.ts harness                 # run + score the pipeline on the sample session
 *   tsx src/cli.ts analyze <db> [session]  # analyze a real recorder DB → SOPs in the catalog
 *
 * Default model is the offline MockModelProvider — no network, no API key (M5). The DB
 * adapter is imported lazily so `harness` runs even if node-sqlite3-wasm isn't installed.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeSession, type AnalysisResult } from './pipeline'
import { createProvider } from './select-provider'
import { buildHandbook, type Handbook } from './handbook'
import { runHarness, type HarnessMetrics } from './harness'
import { DEFAULT_PIPELINE_CONFIG } from './schemas'

const HERE = resolve(fileURLToPath(import.meta.url), '..')
const REPO_ROOT = resolve(HERE, '../../..')
const CATALOG_DIR = join(REPO_ROOT, 'services', 'catalog', 'generated')
const KB_DIR = join(REPO_ROOT, 'services', 'catalog', 'knowledge-base')
const ANALYSIS_DB = join(REPO_ROOT, 'services', 'analysis', 'data', 'relay-analysis.db')

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2)
  switch (cmd) {
    case 'harness':
      await cmdHarness()
      break
    case 'analyze':
      await cmdAnalyze(rest)
      break
    case 'teach':
      await cmdTeach(rest)
      break
    default:
      usage()
      process.exitCode = cmd ? 1 : 0
  }
}

function usage(): void {
  console.log(
    [
      'Relay analysis pipeline',
      '',
      '  tsx src/cli.ts harness                 Run + score the pipeline on the sample session (mock)',
      '  tsx src/cli.ts analyze <db> [session]  Analyze a recorder SQLite DB → SOPs + handbook',
      '  tsx src/cli.ts teach [query]           Recall a catalogued job-process handbook (teacher)',
      '',
      'Model provider via RELAY_MODEL_PROVIDER=claude-cli|mock (default mock, offline).'
    ].join('\n')
  )
}

async function cmdHarness(): Promise<void> {
  console.log('\n▶ Running analysis pipeline on the sample session (mock model, offline)…\n')
  const { metrics, result } = await runHarness()
  printMetrics(metrics)
  printSops(result)
  const written = writeCatalog(result)
  console.log(`\n📁 Wrote ${result.sops.length} SOP file(s) to ${written}\n`)
}

async function cmdAnalyze(rest: string[]): Promise<void> {
  const dbPath = rest[0]
  if (!dbPath) {
    console.error('Error: analyze requires a database path.\n')
    usage()
    process.exitCode = 1
    return
  }
  // Lazy import: only the analyze path needs the SQLite engine.
  const { AnalysisStore } = await import('./store')
  const store = new AnalysisStore(resolve(dbPath))
  try {
    const sessionId = rest[1] ?? store.latestSessionId()
    if (!sessionId) {
      console.error('No sessions found in the database.')
      process.exitCode = 1
      return
    }
    const frames = store.readSession(sessionId)
    const provider = createProvider()
    console.log(`\n▶ Analyzing session ${sessionId} (${frames.length} frames)…\n`)
    const result = await analyzeSession(sessionId, frames, provider, DEFAULT_PIPELINE_CONFIG)
    store.writeAnalysis(result)
    printSelection(result)
    printSops(result)
    const written = writeCatalog(result)
    console.log(
      `\n✅ Persisted ${result.windows.length} windows, ${result.events.length} events, ` +
        `${result.activities.length} activities, ${result.sops.length} SOPs to the DB.`
    )
    console.log(`📁 SOP JSON written to ${written}`)

    // Consolidate the session's SOPs into one living job-process handbook + catalog it.
    const handbook = buildHandbook(result)
    const mdPath = writeHandbook(handbook)
    const { KnowledgeStore } = await import('./knowledge-store')
    const kb = new KnowledgeStore(ANALYSIS_DB)
    try {
      kb.upsert(handbook, sessionId, Date.now())
    } finally {
      kb.close()
    }
    console.log(`\n📘 Handbook "${handbook.title}" (${handbook.category}) → ${mdPath}`)
    console.log(`🗄  Catalogued in ${ANALYSIS_DB} (recall it with: ./run.sh teach "${handbook.category}")\n`)
  } finally {
    store.close()
  }
}

/** Teacher retrieval: pull the catalogued handbook the new employee needs from the KB. */
async function cmdTeach(rest: string[]): Promise<void> {
  const query = rest.join(' ').trim() || undefined
  const { KnowledgeStore } = await import('./knowledge-store')
  const kb = new KnowledgeStore(ANALYSIS_DB)
  try {
    const hit = kb.find(query)
    if (!hit) {
      const all = kb.list()
      if (all.length === 0) {
        console.log('No catalogued job processes yet. Run `analyze` first.')
      } else {
        console.log(`No match for "${query ?? ''}". Known processes:`)
        for (const p of all) console.log(`  - ${p.title} (${p.category})`)
      }
      process.exitCode = 1
      return
    }
    console.log(`\n🎓 Teacher recalling: ${hit.title} (${hit.category})\n`)
    console.log(hit.handbookMd)
  } finally {
    kb.close()
  }
}

/* ------------------------------- output -------------------------------- */

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`
}

function printSelection(result: AnalysisResult): void {
  const s = result.selection
  console.log(
    `Frames in: ${s.framesIn} | kept: ${s.kept} | deduped: ${s.droppedDuplicate} | ` +
      `over-budget dropped: ${s.droppedOverBudget} | budget savings: ${pct(s.framesIn ? 1 - s.kept / s.framesIn : 0)}`
  )
}

function printMetrics(m: HarnessMetrics): void {
  const rows: Array<[string, string]> = [
    ['Frames in → keyframes kept', `${m.framesIn} → ${m.keyframesKept}`],
    ['Frame-budget savings (dedup)', pct(m.frameBudgetSavings)],
    ['Windows / events / activities / SOPs', `${m.windows} / ${m.events} / ${m.activities} / ${m.sops}`],
    ['OCR error rate (labelled misreads)', pct(m.ocrErrorRate)],
    ['Action recognition — coherence', pct(m.actionRecognitionCoherence)],
    ['Action recognition — accuracy vs truth', pct(m.actionRecognitionAccuracy)],
    ['Verbatim precision (of verified values)', pct(m.verbatimValuePrecision)],
    ['Verbatim coverage (of values that matter)', pct(m.verbatimValueCoverage)],
    ['Unverified values flagged (M3 guard)', String(m.unverifiedValueCount)]
  ]
  const w = Math.max(...rows.map((r) => r[0].length))
  console.log('── Validation metrics ' + '─'.repeat(40))
  for (const [k, v] of rows) console.log(`  ${k.padEnd(w)}   ${v}`)
  console.log('─'.repeat(62))
}

function printSops(result: AnalysisResult): void {
  for (const sop of result.sops) {
    console.log(`\n📋 ${sop.title}`)
    console.log(`   Trigger: ${sop.trigger}`)
    sop.steps.forEach((s, i) => {
      const flag =
        s.verifiedVerbatim === undefined ? '' : s.verifiedVerbatim ? ' ✓verified' : ' ⚠unverified'
      const ev = s.evidenceOcrSnippet ? `  «${s.evidenceOcrSnippet}»` : ''
      console.log(`   ${i + 1}. ${s.action}${flag}${ev}`)
    })
    if (sop.gotchas.length) console.log(`   Gotchas: ${sop.gotchas.join(' | ')}`)
  }
}

function writeCatalog(result: AnalysisResult): string {
  const dir = join(CATALOG_DIR, result.sessionId)
  mkdirSync(dir, { recursive: true })
  for (const sop of result.sops) {
    writeFileSync(join(dir, `${sop.id}.json`), JSON.stringify(sop, null, 2))
  }
  const index = result.sops.map((s) => ({ id: s.id, title: s.title, steps: s.steps.length }))
  writeFileSync(join(dir, 'index.json'), JSON.stringify(index, null, 2))
  return dir
}

/** Write the living handbook to knowledge-base/<slug>/<slug>.md (one dir per job function). */
function writeHandbook(h: Handbook): string {
  const dir = join(KB_DIR, h.slug)
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${h.slug}.md`)
  writeFileSync(file, h.markdown)
  return file
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
