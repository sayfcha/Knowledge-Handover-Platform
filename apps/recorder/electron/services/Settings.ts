import { app } from 'electron'
import { join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

export interface SettingsShape {
  /** Explicit consent must be true before any capture can start. */
  consentGiven: boolean
  /** App names that must never be captured (matched case-insensitively, substring). */
  excludedApps: string[]
}

const DEFAULTS: SettingsShape = {
  consentGiven: false,
  excludedApps: [
    '1Password',
    'Bitwarden',
    'KeePass',
    'LastPass',
    'Dashlane',
    'Keychain Access',
    'Proton Pass'
  ]
}

/** Tiny JSON-file settings store in the OS userData dir. No external dependency. */
export class Settings {
  private readonly file: string
  private data: SettingsShape

  constructor() {
    const dir = app.getPath('userData')
    mkdirSync(dir, { recursive: true })
    this.file = join(dir, 'recorder-settings.json')
    this.data = this.load()
  }

  private load(): SettingsShape {
    if (!existsSync(this.file)) return { ...DEFAULTS }
    try {
      const parsed = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<SettingsShape>
      return { ...DEFAULTS, ...parsed }
    } catch {
      return { ...DEFAULTS }
    }
  }

  private persist(): void {
    writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8')
  }

  getConsent(): boolean {
    return this.data.consentGiven
  }

  setConsent(granted: boolean): boolean {
    this.data.consentGiven = granted
    this.persist()
    return this.data.consentGiven
  }

  getExclusions(): string[] {
    return [...this.data.excludedApps]
  }

  setExclusions(apps: string[]): string[] {
    this.data.excludedApps = apps.map((a) => a.trim()).filter(Boolean)
    this.persist()
    return this.getExclusions()
  }

  /** True if the given app/window should be skipped for privacy. */
  isExcluded(appName?: string, windowTitle?: string): boolean {
    return this.isExcludedText(`${appName ?? ''} ${windowTitle ?? ''}`)
  }

  /** True if any excluded app name appears (case-insensitive) in the given text. */
  isExcludedText(text: string): boolean {
    if (this.data.excludedApps.length === 0) return false
    const hay = text.toLowerCase()
    return this.data.excludedApps.some((ex) => ex && hay.includes(ex.toLowerCase()))
  }
}
