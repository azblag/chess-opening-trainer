import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import { importPgn, suggestedName, treeFromPgn } from './pgnImporter'

const messy = readFileSync(join(__dirname, 'fixtures', 'messy.pgn'), 'utf8')

describe('importPgn', () => {
  it('imports a messy real-world file with the right summary', () => {
    const { tree, report } = treeFromPgn(messy, 'white')
    expect(report).toEqual({
      games: 6,
      imported: 5,
      newMoves: 37,
      mergedMoves: 35,
      truncated: [
        {
          game: 'Game 3 (Kasparov, G – Topalov, V)',
          message: 'Truncated at 7. Nd5: not a legal move there.'
        }
      ],
      skipped: [
        {
          game: 'Game 4 (Endgame study)',
          message: 'Starts from a set-up position; repertoires start from the opening position.'
        }
      ],
      warnings: [{ game: 'Game 6 (Broken)', message: 'A comment was never closed.' }]
    })
    expect(tree.size).toBe(37) // every move once
    expect(tree.lines().map((l) => l.key)).toEqual([
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1',
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 a6 O-O d6',
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7',
      'e4 e5 Nf3 Nc6 Bc4 Be7 d4'
    ])
    // Comments become notes, without the board-markup commands.
    expect(tree.nodeAt(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])?.annotation).toBe('The Italian.')
    expect(tree.nodeAt(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3'])?.annotation).toBe(
      'Quiet, avoids the Two Knights mess.'
    )
  })

  it('keeps variations of an illegal move, which start before it', () => {
    const { tree, report } = treeFromPgn('1. e4 e5 2. Ke3 (2. Nf3 Nc6) 2... Nc6 *', 'white')
    expect(tree.lines().map((l) => l.key)).toEqual(['e4 e5 Nf3 Nc6'])
    expect(report.truncated).toEqual([
      { game: 'Game 1', message: 'Truncated at 2. Ke3: not a legal move there.' }
    ])
  })

  it('merges into a tree that already has moves, keeping its notes', () => {
    const tree = new RepertoireTree('white')
    tree.addLine([{ san: 'e4', annotation: 'Mine.' }, 'e5'])
    const report = importPgn('1. e4 {Theirs.} e5 {New note.} 2. Nf3 *', tree)
    expect(report).toMatchObject({ newMoves: 1, mergedMoves: 2, imported: 1 })
    expect(tree.nodeAt(['e4'])?.annotation).toBe('Mine.')
    expect(tree.nodeAt(['e4', 'e5'])?.annotation).toBe('New note.')
  })

  it('reports a file with nothing to import', () => {
    expect(treeFromPgn('', 'white').report).toMatchObject({
      games: 0,
      imported: 0,
      failure: 'No games were found in the file. Is it a PGN file?'
    })
    const { report } = treeFromPgn('[Event "x"]\n\n1. Ke2 *\n\n[Event "y"]\n*', 'white')
    expect(report).toMatchObject({
      games: 2,
      imported: 0,
      failure: 'None of the games had a legal move to import.',
      skipped: [{ game: 'Game 2 (y)', message: 'Has no moves.' }]
    })
    expect(report.truncated).toHaveLength(1)
  })

  it('accepts a set-up position that is just the start position', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const { report } = treeFromPgn(`[SetUp "1"]\n[FEN "${start}"]\n\n1. d4 *`, 'white')
    expect(report).toMatchObject({ imported: 1, skipped: [] })
  })

  it('refuses a file over 5 MB', () => {
    expect(treeFromPgn('1. e4 '.repeat(1_000_000), 'white').report.failure).toBe(
      'The file is larger than 5 MB.'
    )
  })
})

describe('suggestedName', () => {
  it('uses the first event unless it is a generic online one, else the file name', () => {
    expect(suggestedName(messy, 'x.pgn')).toBe('My Italian repertoire')
    expect(suggestedName('[Event "Rated Blitz game"]\n1. e4 *', 'my-games.PGN')).toBe('my-games')
    expect(suggestedName('1. e4 *', '.pgn')).toBe('Imported repertoire')
  })
})
