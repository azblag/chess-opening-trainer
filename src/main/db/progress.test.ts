import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CuratedOpening } from '../../core/openings'
import { recordAttempt } from './progress'
import { getRepertoire, syncCuratedOpenings } from './repertoires'
import { migrate } from './schema'

const opening: CuratedOpening = {
  id: 'test',
  name: 'Test',
  color: 'white',
  summary: 'For tests.',
  lines: ['1. e4 e5 2. Nf3', '1. e4 c5 2. Nf3']
}
const NOW = new Date('2026-12-10T12:00:00Z')

let db: Database.Database
beforeEach(() => {
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  syncCuratedOpenings(db, [opening])
})
afterEach(() => db.close())

const firstLine = (): number => getRepertoire(db, 1)!.lines[0].id

describe('recordAttempt', () => {
  it('starts every line as new', () => {
    expect(getRepertoire(db, 1)!.lines).toEqual([
      expect.objectContaining({ ease: 2.5, intervalDays: 0, dueAt: null, reps: 0, lapses: 0 }),
      expect.objectContaining({ dueAt: null })
    ])
  })

  it('reschedules a passed line and logs the attempt', () => {
    const result = recordAttempt(db, { lineId: firstLine(), mistakes: 0 }, NOW)
    expect(result.passed).toBe(true)
    expect(result.line).toMatchObject({
      reps: 1,
      intervalDays: 1,
      dueAt: '2026-12-11T12:00:00.000Z'
    })
    expect(getRepertoire(db, 1)!.lines[0]).toEqual(result.line)
    expect(db.prepare('SELECT mistakes, result, at FROM attempts').all()).toEqual([
      { mistakes: 0, result: 'pass', at: NOW.toISOString() }
    ])
  })

  it('makes a failed line due now', () => {
    const result = recordAttempt(db, { lineId: firstLine(), mistakes: 2 }, NOW)
    expect(result.passed).toBe(false)
    expect(result.line).toMatchObject({ reps: 0, dueAt: NOW.toISOString() })
    expect(db.prepare('SELECT result FROM attempts').get()).toEqual({ result: 'fail' })
  })

  it('rejects unknown lines and bad input without writing anything', () => {
    expect(() => recordAttempt(db, { lineId: 999, mistakes: 0 }, NOW)).toThrow(/No line/)
    expect(() => recordAttempt(db, { lineId: firstLine(), mistakes: -1 }, NOW)).toThrow(/Invalid/)
    expect(db.prepare('SELECT COUNT(*) AS n FROM attempts').get()).toEqual({ n: 0 })
  })
})
