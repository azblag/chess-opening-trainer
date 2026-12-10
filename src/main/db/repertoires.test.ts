import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildOpeningTree, type CuratedOpening } from '../../core/openings'
import { treeFromMoves } from '../../core/repertoire/fromMoves'
import { getRepertoire, listRepertoires, syncCuratedOpenings } from './repertoires'
import { MIGRATIONS, migrate } from './schema'

const opening: CuratedOpening = {
  id: 'test-opening',
  name: 'Test Opening',
  color: 'white',
  summary: 'For tests.',
  lines: ['1. e4 {King pawn.} e5 2. Nf3', '1. e4 c5 2. Nf3']
}

let db: Database.Database

beforeEach(() => {
  db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
})

afterEach(() => db.close())

const count = (table: string): number =>
  (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n

describe('migrate', () => {
  it('runs every migration once and records the version', () => {
    expect(db.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length)
    expect(migrate(db)).toBe(MIGRATIONS.length) // a second run changes nothing
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((r) => (r as { name: string }).name)
    expect(tables).toEqual(['attempts', 'games', 'lines', 'nodes', 'repertoires', 'settings'])
  })

  it('refuses a database from a newer app', () => {
    db.pragma(`user_version = ${MIGRATIONS.length + 1}`)
    expect(() => migrate(db)).toThrow(/newer version/)
  })
})

describe('syncCuratedOpenings', () => {
  it('seeds an opening as a root, its moves and one line per leaf', () => {
    expect(syncCuratedOpenings(db, [opening]).synced).toEqual(['test-opening'])
    expect(listRepertoires(db)).toEqual([
      {
        id: 1,
        name: 'Test Opening',
        color: 'white',
        source: 'curated:test-opening',
        description: 'For tests.',
        lineCount: 2
      }
    ])
    expect(count('nodes')).toBe(1 + 5) // root + e4, e5, Nf3, c5, Nf3
  })

  it('skips an opening whose content has not changed', () => {
    syncCuratedOpenings(db, [opening])
    expect(syncCuratedOpenings(db, [opening]).synced).toEqual([])
    expect(count('nodes')).toBe(6)
  })

  it('merges a changed opening without duplicating moves or losing progress', () => {
    syncCuratedOpenings(db, [opening])
    db.prepare('UPDATE lines SET reps = 3').run()

    const updated: CuratedOpening = {
      ...opening,
      lines: [
        '1. e4 {Best by test.} e5 2. Nf3',
        '1. e4 c5 2. Nf3',
        '1. e4 e5 2. Bc4' // new branch
      ]
    }
    expect(syncCuratedOpenings(db, [updated]).synced).toEqual(['test-opening'])
    expect(count('repertoires')).toBe(1)
    expect(count('nodes')).toBe(7)
    expect(count('lines')).toBe(3)
    expect(db.prepare('SELECT reps FROM lines ORDER BY id').all()).toEqual([
      { reps: 3 },
      { reps: 3 },
      { reps: 0 }
    ])
    const e4 = db.prepare("SELECT annotation FROM nodes WHERE san = 'e4'").get()
    expect(e4).toEqual({ annotation: 'Best by test.' })
  })

  it('rolls back an opening with an illegal move, leaving nothing behind', () => {
    const broken: CuratedOpening = { ...opening, id: 'broken', lines: ['1. e4 e5 2. Ke3'] }
    expect(() => syncCuratedOpenings(db, [broken])).toThrow(/Illegal move/)
    expect(count('repertoires')).toBe(0)
  })

  it('enforces one move per (parent, san)', () => {
    syncCuratedOpenings(db, [opening])
    const e4 = db
      .prepare("SELECT id, repertoire_id, parent_id, fen FROM nodes WHERE san = 'e4'")
      .get() as {
      repertoire_id: number
      parent_id: number
      fen: string
    }
    expect(() =>
      db
        .prepare(
          'INSERT INTO nodes (repertoire_id, parent_id, ply, san, fen) VALUES (?, ?, 1, ?, ?)'
        )
        .run(e4.repertoire_id, e4.parent_id, 'e4', e4.fen)
    ).toThrow(/UNIQUE/)
  })
})

describe('getRepertoire', () => {
  it('returns moves that rebuild the same tree', () => {
    syncCuratedOpenings(db, [opening])
    const data = getRepertoire(db, 1)!
    expect(data.moves).toHaveLength(5)

    const { tree, nodeIds } = treeFromMoves(data.color, data.rootId, data.moves)
    expect(tree.lines().map((l) => l.key)).toEqual(
      buildOpeningTree(opening)
        .lines()
        .map((l) => l.key)
    )
    expect(tree.nodeAt(['e4'])!.annotation).toBe('King pawn.')
    expect(nodeIds.get(tree.root)).toBe(data.rootId)
  })

  it('returns null for an unknown id', () => {
    expect(getRepertoire(db, 99)).toBeNull()
  })

  it('deletes a repertoire’s nodes and lines with it', () => {
    syncCuratedOpenings(db, [opening])
    db.prepare('DELETE FROM repertoires').run()
    expect(count('nodes')).toBe(0)
    expect(count('lines')).toBe(0)
  })
})
