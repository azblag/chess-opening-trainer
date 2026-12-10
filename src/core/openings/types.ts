import type { Color } from '../game'

/** An opening shipped with the app. */
export interface CuratedOpening {
  /** Stable id, used as the repertoire's source key. */
  id: string
  name: string
  /** The side the user plays in this opening. */
  color: Color
  eco?: string
  /** One sentence on the plan, for the home screen. */
  summary: string
  /**
   * Each line as PGN movetext from the first move, without variations. Lines that
   * share a start are merged, so a branch is written out in full each time.
   */
  lines: string[]
}
