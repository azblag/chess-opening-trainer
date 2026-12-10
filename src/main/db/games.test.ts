import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listGames, saveGame, setGameReview } from './games'
import { migrate } from './schema'

let db: Database.Database
beforeEach(() => {
  db = new Database(':memory:')
  migrate(db)
})
afterEach(() => db.close())

const PGN = '1. e4 e5 2. Nf3 *'

describe('games', () => {
  it('saves a game, newest first, without a review until one is set', () => {
    const first = saveGame(db, { pgn: PGN, botElo: 1500 })
    const second = saveGame(db, { pgn: '1. d4 *', botElo: 1200 })
    expect(listGames(db).map((g) => [g.id, g.pgn, g.botElo, g.review])).toEqual([
      [second, '1. d4 *', 1200, null],
      [first, PGN, 1500, null]
    ])
  })

  it('stores the review and reads it back', () => {
    const id = saveGame(db, { pgn: PGN, botElo: 1500 })
    const review = [{ index: 0, san: 'e4', lossCp: 0, kind: null }]
    setGameReview(db, id, review)
    expect(listGames(db)[0].review).toEqual(review)
  })

  it('updates a game played on, dropping its old review', () => {
    const id = saveGame(db, { pgn: PGN, botElo: 1500 })
    setGameReview(db, id, [])
    expect(saveGame(db, { id, pgn: `${PGN} Nc6`, botElo: 1500 })).toBe(id)
    expect(listGames(db)).toEqual([
      expect.objectContaining({ id, pgn: `${PGN} Nc6`, review: null })
    ])
  })

  it('rejects bad input and unknown games', () => {
    expect(() => saveGame(db, { pgn: '', botElo: 1500 })).toThrow(/PGN/)
    expect(() => saveGame(db, { pgn: PGN, botElo: 1.5 })).toThrow(/Elo/)
    expect(() => saveGame(db, { id: 99, pgn: PGN, botElo: 1500 })).toThrow(/No game/)
    expect(() => setGameReview(db, 99, [])).toThrow(/No game/)
    const id = saveGame(db, { pgn: PGN, botElo: 1500 })
    expect(() => setGameReview(db, id, { not: 'a list' })).toThrow(/Invalid review/)
  })
})
