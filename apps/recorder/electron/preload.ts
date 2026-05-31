import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from './ipc/channels'
import type { RecorderApi } from '../shared/types'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: RecorderApi = {
  getConsent: () => ipcRenderer.invoke(IPC.ConsentGet),
  setConsent: (granted) => ipcRenderer.invoke(IPC.ConsentSet, granted),

  getPermissionStatus: () => ipcRenderer.invoke(IPC.PermissionStatus),
  requestScreenAccess: () => ipcRenderer.invoke(IPC.PermissionRequestScreen),

  startCapture: () => ipcRenderer.invoke(IPC.CaptureStart),
  pauseCapture: () => ipcRenderer.invoke(IPC.CapturePause),
  resumeCapture: () => ipcRenderer.invoke(IPC.CaptureResume),
  stopCapture: () => ipcRenderer.invoke(IPC.CaptureStop),
  getStats: () => ipcRenderer.invoke(IPC.StatsGet),

  saveAnnotation: (input) => ipcRenderer.invoke(IPC.AnnotationSave, input),

  getExclusions: () => ipcRenderer.invoke(IPC.ExclusionGet),
  setExclusions: (apps) => ipcRenderer.invoke(IPC.ExclusionSet, apps),

  resizeHeight: (height) => ipcRenderer.invoke(IPC.WindowResize, height),

  onCaptureEvent: (cb) => subscribe(IPC.CaptureEvent, cb),
  onStats: (cb) => subscribe(IPC.StatsUpdate, cb),
  onError: (cb) => subscribe(IPC.PipelineError, cb)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose preload API:', error)
  }
} else {
  // Fallback for the (non-default) case where context isolation is disabled.
  ;(globalThis as unknown as { api: RecorderApi }).api = api
}
