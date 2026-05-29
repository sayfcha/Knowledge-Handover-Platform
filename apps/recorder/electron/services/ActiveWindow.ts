/**
 * Best-effort foreground-window probe. `get-windows` is an optional dependency: if it
 * isn't installed, fails to load, or is blocked by the OS (e.g. missing macOS
 * accessibility permission), every call degrades gracefully to an empty result.
 */

export interface ActiveWindowInfo {
  app?: string
  title?: string
}

interface WinInfo {
  title?: string
  owner?: { name?: string }
}
type GetWindowsModule = {
  activeWindow: () => Promise<WinInfo | undefined>
  openWindows?: () => Promise<WinInfo[]>
}

let modulePromise: Promise<GetWindowsModule | null> | undefined
let available = true

function loadModule(): Promise<GetWindowsModule | null> {
  if (!modulePromise) {
    modulePromise = import('get-windows')
      .then((m) => (m as unknown as GetWindowsModule) ?? null)
      .catch(() => {
        available = false
        return null
      })
  }
  return modulePromise
}

export function isActiveWindowAvailable(): boolean {
  return available
}

export async function getActiveWindow(): Promise<ActiveWindowInfo> {
  try {
    const mod = await loadModule()
    if (!mod) return {}
    const win = await mod.activeWindow()
    if (!win) return {}
    return { app: win.owner?.name, title: win.title }
  } catch {
    available = false
    return {}
  }
}

/**
 * Best-effort list of "app — title" strings for every currently open window. Used to
 * detect a visible sensitive app even when it isn't the focused window (capture grabs the
 * whole display). Returns [] if unavailable. Requires the same OS permissions as activeWindow.
 */
export async function getOpenWindowLabels(): Promise<string[]> {
  try {
    const mod = await loadModule()
    if (!mod?.openWindows) return []
    const wins = await mod.openWindows()
    return wins.map((w) => `${w.owner?.name ?? ''} ${w.title ?? ''}`.trim()).filter(Boolean)
  } catch {
    return []
  }
}
