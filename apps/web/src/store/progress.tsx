import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// Gamification state: XP, level, badges, per-topic competency. Persisted to
// localStorage so progress survives a refresh during the demo.
// ─────────────────────────────────────────────────────────────────────────────

export interface ProgressState {
  xp: number
  badges: string[]
  competency: Record<string, number> // topic -> 0..100
  resolutions: number
  completedScenarios: string[]
}

const STORAGE_KEY = 'relay.progress.v1'

const DEFAULT: ProgressState = {
  xp: 0,
  badges: [],
  competency: {},
  resolutions: 0,
  completedScenarios: [],
}

// Level thresholds (cumulative XP needed to *reach* each level).
const LEVELS = [0, 80, 200, 380, 620, 920, 1300]

export function levelFromXp(xp: number) {
  let level = 1
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) level = i + 1
  const floor = LEVELS[level - 1] ?? 0
  const ceil = LEVELS[level] ?? floor + 400
  const into = xp - floor
  const span = Math.max(ceil - floor, 1)
  return { level, into, span, pct: Math.min(100, Math.round((into / span) * 100)), nextAt: ceil }
}

interface Ctx extends ProgressState {
  addXp: (n: number) => void
  awardBadge: (id: string) => void
  bumpCompetency: (topic: string, to: number) => void
  recordResolution: () => void
  completeScenario: (id: string, topic: string, xp: number) => void
  reset: () => void
}

const ProgressContext = createContext<Ctx | null>(null)

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT
    } catch {
      return DEFAULT
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  const api = useMemo<Ctx>(() => {
    const addXp = (n: number) =>
      setState((s) => {
        const before = levelFromXp(s.xp).level
        const xp = s.xp + n
        const after = levelFromXp(xp).level
        let badges = s.badges
        if (after >= 3 && before < 3 && !badges.includes('rising-star')) {
          badges = [...badges, 'rising-star']
        }
        return { ...s, xp, badges }
      })

    const awardBadge = (id: string) =>
      setState((s) => (s.badges.includes(id) ? s : { ...s, badges: [...s.badges, id] }))

    const bumpCompetency = (topic: string, to: number) =>
      setState((s) => ({
        ...s,
        competency: { ...s.competency, [topic]: Math.max(s.competency[topic] ?? 0, to) },
      }))

    const recordResolution = () => setState((s) => ({ ...s, resolutions: s.resolutions + 1 }))

    const completeScenario = (id: string, topic: string, xp: number) =>
      setState((s) => {
        if (s.completedScenarios.includes(id)) return s
        const before = levelFromXp(s.xp).level
        const newXp = s.xp + xp
        const after = levelFromXp(newXp).level
        const badges = [...s.badges]
        if (after >= 3 && before < 3 && !badges.includes('rising-star')) badges.push('rising-star')
        return {
          ...s,
          xp: newXp,
          completedScenarios: [...s.completedScenarios, id],
          competency: { ...s.competency, [topic]: Math.max(s.competency[topic] ?? 0, 85) },
          badges,
        }
      })

    const reset = () => setState(DEFAULT)

    return { ...state, addXp, awardBadge, bumpCompetency, recordResolution, completeScenario, reset }
  }, [state])

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const ctx = useContext(ProgressContext)
  if (!ctx) throw new Error('useProgress must be used within ProgressProvider')
  return ctx
}
