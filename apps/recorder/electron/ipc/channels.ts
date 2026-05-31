/** Typed IPC channel names shared by main and preload. */
export const IPC = {
  // renderer -> main (invoke / handle)
  ConsentGet: 'consent:get',
  ConsentSet: 'consent:set',
  PermissionStatus: 'permission:status',
  PermissionRequestScreen: 'permission:request-screen',
  CaptureStart: 'capture:start',
  CapturePause: 'capture:pause',
  CaptureResume: 'capture:resume',
  CaptureStop: 'capture:stop',
  StatsGet: 'stats:get',
  AnnotationSave: 'annotation:save',
  ExclusionGet: 'exclusion:get',
  ExclusionSet: 'exclusion:set',
  WindowResize: 'window:resize',

  // main -> renderer (send / on)
  CaptureEvent: 'capture:event',
  StatsUpdate: 'stats:update',
  PipelineError: 'pipeline:error'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]
