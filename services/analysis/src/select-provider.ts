/**
 * Provider selection. `RELAY_MODEL_PROVIDER=claude-cli` switches `analyze` to the real VLM;
 * anything else (default) stays on the offline mock. The harness deliberately does NOT use
 * this — it always runs the mock so the demo safety net works with no network and no CLI.
 */
import { spawnSync } from 'node:child_process'
import { type ModelProvider } from './schemas'
import { MockModelProvider } from './provider'
import { ClaudeCliProvider } from './claude-cli-provider'

export function createProvider(): ModelProvider {
  const which = (process.env.RELAY_MODEL_PROVIDER ?? 'mock').toLowerCase()
  if (which === 'claude-cli' || which === 'claude') {
    const ok = claudeAvailable()
    console.log(
      `▶ provider = claude-cli ${ok ? '(claude binary found)' : '(⚠ claude binary MISSING → per-frame mock fallback)'}`
    )
    return new ClaudeCliProvider()
  }
  console.log('▶ provider = mock (offline)')
  return new MockModelProvider()
}

function claudeAvailable(): boolean {
  try {
    // shell:true on Windows so the `claude` .cmd/.exe shim resolves (plain spawn ENOENTs).
    return spawnSync('claude', ['--version'], { timeout: 5000, shell: process.platform === 'win32' }).status === 0
  } catch {
    return false
  }
}
