import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CuratedOpening } from '../../core/openings'
import { getOverview } from './overview'
import { recordAttempt } from './progress'
import { getRepertoire, syncCuratedOpenings } from './repertoires'
import { migrate } from './schema'

const white: CuratedOpening = {
  id: 'w',
  name: 'White one',
  color: 'white',
  summary: 'W.',
  lines: ['1. e4 e5 2. Nf3', '1. e4 c5 2. Nf3', '1. e4 e6 2. d4']
}
const black: CuratedOpening = {
  id: 'b',
  name: 'Black one',
  color: 'black',
  summary: 'B.',
  lines: ['1. d4 d5']
}
const NOW = new Date('2026-12-10T12:00:00Z')
const END_OF_DAY = new Date('2026-12-10T23:59:59Z')

let db: Database.Database
beforeEach(() => {
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  syncCuratedOpenings(db, [white, black])
})
afterEach(() => db.close())

describe('getOverview', () => {
  it('starts with every line new and no accuracy', () => {
    expect(getOverview(db, END_OF_DAY)).toEqual([
      expect.objectContaining({
        name: 'White one',
        lineCount: 3,
        due: 0,
        fresh: 3,
        attempts: 0,
        accuracy: null
      }),
      expect.objectContaining({ name: 'Black one', color: 'black', lineCount: 1, fresh: 1 })
    ])
  })

  it('counts due lines and accuracy from attempts', () => {
    const [a, b] = getRepertoire(db, 1)!.lines
    recordAttempt(db, { lineId: a.id, mistakes: 2 }, NOW) // failed: due again now
    recordAttempt(db, { lineId: b.id, mistakes: 0 }, NOW) // passed: due tomorrow
    recordAttempt(db, { lineId: b.id, mistakes: 0 }, NOW)
    const [overview] = getOverview(db, END_OF_DAY)
    expect(overview).toMatchObject({ due: 1, fresh: 1, attempts: 3 })
    expect(overview.accuracy).toBeCloseTo(2 / 3)
    // A week later both drilled lines are due.
    expect(getOverview(db, new Date('2026-12-17T23:59:59Z'))[0]).toMatchObject({ due: 2 })
  })

  it('leaves out lines that no longer end at a leaf', () => {
    syncCuratedOpenings(db, [{ ...white, lines: [...white.lines, '1. e4 e5 2. Nf3 Nc6'] }, black])
    // "e4 e5 Nf3" now continues, so its old line isn't drillable; "...Nc6" is new.
    expect(getOverview(db, END_OF_DAY)[0]).toMatchObject({ lineCount: 3, fresh: 3 })
  })
})
