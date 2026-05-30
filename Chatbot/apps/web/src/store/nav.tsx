import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// App navigation + cross-tab focus. Lets any component (e.g. a source citation
// deep inside Ask Jacob or Train) jump to the Knowledge graph and highlight the
// exact document it came from.
// ─────────────────────────────────────────────────────────────────────────────

export type View = 'dashboard' | 'assist' | 'train' | 'sources' | 'journey' | 'companion'

interface NavCtx {
  view: View
  setView: (v: View) => void
  focusDocId: string | null
  /** Jump to the Knowledge tab and select a specific document in the graph. */
  goToDoc: (docId: string) => void
  clearFocus: () => void
}

const Ctx = createContext<NavCtx | null>(null)

export function NavProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>('dashboard')
  const [focusDocId, setFocusDocId] = useState<string | null>(null)

  const api = useMemo<NavCtx>(
    () => ({
      view,
      setView,
      focusDocId,
      goToDoc: (docId: string) => {
        setFocusDocId(docId)
        setView('sources')
      },
      clearFocus: () => setFocusDocId(null),
    }),
    [view, focusDocId],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useNav() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useNav must be used within NavProvider')
  return ctx
}
