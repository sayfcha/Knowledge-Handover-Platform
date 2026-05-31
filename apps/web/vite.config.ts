import { defineConfig, loadEnv, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

declare const process: { env: Record<string, string | undefined> }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const plugins: PluginOption[] = [react()]
  // SINGLEFILE=1 inlines everything into one index.html — used for the desktop .exe build.
  if (process.env.SINGLEFILE) plugins.push(viteSingleFile())

  return {
    plugins,
    // Relative asset paths so the build also works when loaded over file:// (the Electron
    // overlay). With the default '/', assets resolve to the drive root and 404 → blank window.
    base: './',
    server: {
      port: 5173,
      open: true,
      // Forward /api/* to the Relay API server so the browser never holds the key.
      proxy: {
        '/api': {
          target: env.VITE_API_TARGET || 'http://localhost:8787',
          changeOrigin: true,
        },
      },
    },
  }
})
