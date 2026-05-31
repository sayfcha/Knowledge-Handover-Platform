import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import { ProgressProvider } from './store/progress'
import { OverlayApp } from './overlay/OverlayApp'
import './index.css'

// Inside the native Electron overlay the preload injects window.relayOverlay, so we
// render the compact floating-pill shell; a normal browser gets the full web app.
const inOverlay = typeof window !== 'undefined' && !!window.relayOverlay

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ProgressProvider>{inOverlay ? <OverlayApp /> : <App />}</ProgressProvider>
  </React.StrictMode>,
)
