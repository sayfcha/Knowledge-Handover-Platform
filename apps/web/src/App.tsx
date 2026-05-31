import { Overlay } from './components/Overlay'
import { NavProvider } from './store/nav'

export function App() {
  return (
    <NavProvider>
      <Overlay />
    </NavProvider>
  )
}
