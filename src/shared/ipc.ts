// Types shared by the main process, the preload script and the renderer.

import type { ImportProblem } from '../core/pgn/pgnImporter'
import type { ReviewedMove } from '../core/review/reviewClassifier'
import type { Settings } from './settings'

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

/** A repertoire as the home screen shows it. */
export interface RepertoireOverview {
  id: number
  name: string
  color: 'white' | 'black'
  source: string
  description: string | null
  /** Lines that can be drilled (still ending at a leaf). */
  lineCount: number
  /** Lines due by the end of today. */
  due: number
  /** Lines never drilled. */
  fresh: number
  attempts: number
  /** Share of drills passed (0-1), or null before the first. */
  accuracy: number | null
}

/** One move of a repertoire, as stored: the renderer rebuilds the tree from these. */
export interface RepertoireMove {
  id: number
  parentId: number
  san: string
  annotation: string | null
}

/** A line's spaced-repetition state, keyed by its leaf node. */
export interface StoredLine {
  id: number
  leafNodeId: number
  ease: number
  intervalDays: number
  /** ISO time, or null for a line never drilled. */
  dueAt: string | null
  reps: number
  lapses: number
}

export interface RepertoireData extends RepertoireSummary {
  /** The node id of the start position; first moves have it as their parent. */
  rootId: number
  /** Parents always come before their children. */
  moves: RepertoireMove[]
  lines: StoredLine[]
}

/** The result of one finished drill of a line. */
export interface AttemptInput {
  lineId: number
  mistakes: number
}

export interface AttemptResult {
  passed: boolean
  line: StoredLine
}

/** A spar game to save; with an id, an update of that game. */
export interface GameInput {
  id?: number
  pgn: string
  botElo: number
}

export interface StoredGame {
  id: number
  /** ISO time it was first saved. */
  at: string
  pgn: string
  botElo: number | null
  /** Null until the post-game review finishes. */
  review: ReviewedMove[] | null
}

/** A PGN file to import: into a new repertoire, or merged into `intoId`. */
export interface PgnImportInput {
  fileName: string
  text: string
  /** For a new repertoire. */
  name?: string
  color?: 'white' | 'black'
  intoId?: number
}

export interface PgnImportSummary {
  /** Missing when nothing was imported. */
  repertoireId?: number
  repertoireName: string
  games: number
  /** Games that contributed moves. */
  imported: number
  newMoves: number
  /** Moves already in the repertoire, or repeated within the file. */
  mergedMoves: number
  newLines: number
  truncated: ImportProblem[]
  skipped: ImportProblem[]
  warnings: ImportProblem[]
  /** Why nothing was imported, when nothing was. */
  failure?: string
}

/** IPC channel names, shared so main and preload can't drift apart. */
export const IPC = {
  dbStatus: 'db:status',
  listRepertoires: 'repertoires:list',
  getRepertoire: 'repertoires:get',
  recordAttempt: 'progress:record-attempt',
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  saveGame: 'games:save',
  setGameReview: 'games:set-review',
  listGames: 'games:list',
  importPgn: 'repertoires:import-pgn',
  getOverview: 'repertoires:overview'
} as const

/** The API the preload script exposes to the renderer as `window.api`. */
export interface AppApi {
  getDbStatus(): Promise<DbStatus>
  listRepertoires(): Promise<RepertoireSummary[]>
  /** Null if there is no repertoire with this id. */
  getRepertoire(id: number): Promise<RepertoireData | null>
  /** Saves a finished drill and reschedules its line. */
  recordAttempt(attempt: AttemptInput): Promise<AttemptResult>
  getSettings(): Promise<Settings>
  /** Saves the given settings and returns them all. Rejects a bad value, saving nothing. */
  updateSettings(changes: Partial<Settings>): Promise<Settings>
  /** Saves a spar game (or updates one, given its id) and returns its id. */
  saveGame(game: GameInput): Promise<number>
  setGameReview(id: number, review: ReviewedMove[]): Promise<void>
  /** The most recent games first. */
  listGames(limit?: number): Promise<StoredGame[]>
  /** Imports a PGN file's text as a repertoire, or into one. */
  importPgn(input: PgnImportInput): Promise<PgnImportSummary>
  /** Every repertoire with its due, new and accuracy figures; due counts up to `until` (ISO). */
  getOverview(until: string): Promise<RepertoireOverview[]>
}
