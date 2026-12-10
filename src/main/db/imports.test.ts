import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CuratedOpening } from '../../core/openings'
import { importPgnFile } from './imports'
import { recordAttempt } from './progress'
import { getRepertoire, listRepertoires, syncCuratedOpenings } from './repertoires'
import { migrate } from './schema'

const messy = readFileSync(join(__dirname, '../../core/pgn/fixtures/messy.pgn'), 'utf8')
const curated: CuratedOpening = {
  id: 'test',
  name: 'Test',
  color: 'white',
  summary: 'For tests.',
  lines: ['1. e4 {Curated note.} e5 2. Nf3']
}

let db: Database.Database
beforeEach(() => {
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  syncCuratedOpenings(db, [curated])
})
afterEach(() => db.close())

describe('importPgnFile', () => {
  it('creates a repertoire from a messy file, with a line per leaf', () => {
    const summary = importPgnFile(db, {
      fileName: 'italian.pgn',
      text: messy,
      name: 'My Italian',
      color: 'white'
    })
    expect(summary).toMatchObject({
      repertoireName: 'My Italian',
      games: 6,
      imported: 5,
      newMoves: 37,
      mergedMoves: 35,
      newLines: 7
    })
    expect(summary.truncated).toHaveLength(1)
    const stored = getRepertoire(db, summary.repertoireId!)!
    expect(stored).toMatchObject({
      name: 'My Italian',
      color: 'white',
      source: 'import:italian.pgn',
      lineCount: 7
    })
    expect(stored.moves).toHaveLength(37)
  })

  it('merges into an existing repertoire without duplicates, keeping notes and progress', () => {
    const before = getRepertoire(db, 1)!
    recordAttempt(db, { lineId: before.lines[0].id, mistakes: 0 })

    const summary = importPgnFile(db, {
      fileName: 'more.pgn',
      text: '1. e4 {Imported note.} e5 2. Nf3 Nc6 *\n\n1. e4 e5 2. Nf3 Nc6 *',
      intoId: 1
    })
    // e4, e5 and Nf3 were there; the second game repeats the first.
    expect(summary).toMatchObject({ repertoireId: 1, newMoves: 1, mergedMoves: 7, newLines: 1 })

    const after = getRepertoire(db, 1)!
    expect(after.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
    expect(after.moves[0].annotation).toBe('Curated note.')
    expect(after.lines[0]).toMatchObject({ reps: 1 })
    expect(listRepertoires(db)).toHaveLength(1)
  })

  it('creates nothing when there is nothing to import', () => {
    const summary = importPgnFile(db, {
      fileName: 'empty.pgn',
      text: 'not chess at all',
      name: 'Empty',
      color: 'black'
    })
    expect(summary).toMatchObject({
      imported: 0,
      newMoves: 0,
      failure: 'None of the games had a legal move to import.'
    })
    expect(summary.repertoireId).toBeUndefined()
    expect(listRepertoires(db)).toHaveLength(1)
  })

  it('numbers a file imported twice, and validates its input', () => {
    const input = { fileName: 'a.pgn', text: '1. d4 *', name: 'A', color: 'white' as const }
    importPgnFile(db, input)
    const second = importPgnFile(db, input)
    expect(getRepertoire(db, second.repertoireId!)!.source).toBe('import:a.pgn (2)')

    expect(() => importPgnFile(db, { ...input, name: '  ' })).toThrow(/name/)
    expect(() => importPgnFile(db, { ...input, color: 'red' as never })).toThrow(/color/)
    expect(() => importPgnFile(db, { ...input, intoId: 999 })).toThrow(/No repertoire/)
  })
})
