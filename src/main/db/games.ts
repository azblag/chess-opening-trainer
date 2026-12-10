// Spar games and their reviews. No Electron imports, so it runs under Vitest.

import type Database from 'better-sqlite3'
import type { ReviewedMove } from '../../core/review/reviewClassifier'
import type { GameInput, StoredGame } from '../../shared/ipc'

/** Generous for any real game's PGN; stops a runaway write. */
const MAX_PGN = 100_000
const MAX_REVIEW_JSON = 1_000_000

/**
 * Saves a spar game and returns its id. With an id, updates that game instead (a spar
 * played on after its limit), dropping the old review, which no longer fits.
 */
export function saveGame(db: Database.Database, game: GameInput): number {
  const { id, pgn, botElo } = game
  if (typeof pgn !== 'string' || pgn.length === 0 || pgn.length > MAX_PGN) {
    throw new Error('Invalid game PGN')
  }
  if (!Number.isInteger(botElo)) throw new Error('Invalid bot Elo')
  if (id !== undefined) {
    if (!Number.isInteger(id)) throw new Error('Invalid game id')
    const { changes } = db
      .prepare('UPDATE games SET pgn = ?, bot_elo = ?, review_json = NULL WHERE id = ?')
      .run(pgn, botElo, id)
    if (changes === 0) throw new Error(`No game with id ${id}`)
    return id
  }
  return Number(
    db.prepare('INSERT INTO games (pgn, bot_elo) VALUES (?, ?)').run(pgn, botElo).lastInsertRowid
  )
}

/** Stores a game's finished review. */
export function setGameReview(db: Database.Database, id: number, review: unknown): void {
  if (!Number.isInteger(id)) throw new Error('Invalid game id')
  if (!Array.isArray(review)) throw new Error('Invalid review')
  const json = JSON.stringify(review)
  if (json.length > MAX_REVIEW_JSON) throw new Error('Review too large')
  const { changes } = db.prepare('UPDATE games SET review_json = ? WHERE id = ?').run(json, id)
  if (changes === 0) throw new Error(`No game with id ${id}`)
}

/** The most recent games first. */
export function listGames(db: Database.Database, limit = 20): StoredGame[] {
  const rows = db
    .prepare<
      [number],
      { id: number; at: string; pgn: string; botElo: number | null; reviewJson: string | null }
    >(
      `SELECT id, at, pgn, bot_elo AS botElo, review_json AS reviewJson
       FROM games ORDER BY id DESC LIMIT ?`
    )
    .all(Math.max(1, Math.min(200, Math.floor(limit))))
  return rows.map(({ reviewJson, ...row }) => ({
    ...row,
    review: reviewJson ? (JSON.parse(reviewJson) as ReviewedMove[]) : null
  }))
}
