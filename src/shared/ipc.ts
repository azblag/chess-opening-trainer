// Types shared by the main process, the preload script and the renderer.

export interface DbStatus {
  ok: boolean
  path: string
  sqliteVersion?: string
  launches?: number
  error?: string
}

/** The API the preload script exposes to the renderer as `window.api`. */
export interface AppApi {
  getDbStatus(): Promise<DbStatus>
}
