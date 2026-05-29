import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

// Phase-1 acquisition app. Main + a dedicated OCR worker entry are both built into
// out/main/. Native deps (better-sqlite3, tesseract.js, get-windows) are externalized
// so they load from node_modules / asar-unpacked at runtime instead of being bundled.
export default defineConfig({
  main: {
    // get-windows is an optionalDependency (not auto-detected), but it must stay external
    // so its node-pre-gyp binary resolves from node_modules at runtime instead of being
    // bundled (which also pulls in unused aws-sdk/nock optional requires).
    plugins: [externalizeDepsPlugin({ include: ['get-windows'] })],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/main.ts'),
          'extraction.worker': resolve(
            __dirname,
            'electron/services/extraction/extraction.worker.ts'
          )
        }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'electron/preload.ts') }
      }
    }
  },
  renderer: {
    root: resolve(__dirname),
    plugins: [react()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'index.html') }
      }
    }
  }
})
