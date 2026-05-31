// Exposes a tiny, safe bridge to the renderer. Its mere presence
// (`window.relayOverlay`) is also how the web bundle detects it's running inside the
// native overlay vs. a normal browser tab.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('relayOverlay', {
  setSize: (w, h) => ipcRenderer.send('overlay:setSize', { w, h }),
  minimize: () => ipcRenderer.send('overlay:minimize'),
  close: () => ipcRenderer.send('overlay:close'),
  platform: process.platform,
})
