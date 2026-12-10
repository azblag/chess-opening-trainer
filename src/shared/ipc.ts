// Types shared by the main process, the preload script and the renderer.

export interface DbStatus {
  ok: boolean
  path: string
  sqliteVersion?: string
  schemaVersion?: number
  repertoires?: number
  error?: string
}

export interface RepertoireSummary {
  id: number
  name: string
  color: 'white' | 'black'
  /** 'curated:<opening id>' or 'import:<file name>'. */
  source: string
  description: string | null
  lineCount: number
}

/** One move of a repertoire, as stored: the renderer rebuilds the tree from these. */
export interface RepertoireMove {
  id: number
  parentId: number
  san: string
  annotation: string | null
}

export interface RepertoireData extends RepertoireSummary {
  /** The node id of the start position; first moves have it as their parent. */
  rootId: number
  /** Parents always come before their children. */
  moves: RepertoireMove[]
}

/** IPC channel names, shared so main and preload can't drift apart. */
export const IPC = {
  dbStatus: 'db:status',
  listRepertoires: 'repertoires:list',
  getRepertoire: 'repertoires:get'
} as const

/** The API the preload script exposes to the renderer as `window.api`. */
export interface AppApi {
  getDbStatus(): Promise<DbStatus>
  listRepertoires(): Promise<RepertoireSummary[]>
  /** Null if there is no repertoire with this id. */
  getRepertoire(id: number): Promise<RepertoireData | null>
}
