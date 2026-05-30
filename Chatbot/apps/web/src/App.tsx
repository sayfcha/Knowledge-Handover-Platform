import { AnimatePresence, motion } from 'framer-motion'
import { Sidebar } from './components/Sidebar'
import { Dashboard } from './components/Dashboard'
import { Assist } from './components/Assist'
import { Train } from './components/Train'
import { Sources } from './components/Sources'
import { Journey } from './components/Journey'
import { RelayLauncher } from './components/RelayLauncher'
import { NavProvider, useNav } from './store/nav'

function Shell() {
  const { view, setView } = useNav()

  return (
    <div className="flex h-screen overflow-hidden text-slate-200">
      <Sidebar view={view} setView={setView} />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-8 py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              {view === 'dashboard' && <Dashboard setView={setView} />}
              {view === 'assist' && <Assist />}
              {view === 'train' && <Train />}
              {view === 'journey' && <Journey />}
              {view === 'sources' && <Sources />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <RelayLauncher />
    </div>
  )
}

export function App() {
  return (
    <NavProvider>
      <Shell />
    </NavProvider>
  )
}
