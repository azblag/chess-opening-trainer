import { describe, expect, it } from 'vitest'
import { IllegalMoveError, RepertoireTree, moveLabel } from './RepertoireTree'

const keys = (tree: RepertoireTree): string[] => tree.lines().map((l) => l.key)

describe('RepertoireTree', () => {
  it('starts empty, with the root at the standard position', () => {
    const tree = new RepertoireTree('white')
    expect(tree.root.ply).toBe(0)
    expect(tree.root.fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(tree.size).toBe(0)
    expect(tree.lines()).toEqual([])
  })

  it('stores each move with its SAN, UCI, position and ply', () => {
    const tree = new RepertoireTree('white')
    tree.addLine(['e4', 'e5', 'Nf3'])
    const nf3 = tree.nodeAt(['e4', 'e5', 'Nf3'])!
    expect(nf3).toMatchObject({ san: 'Nf3', uci: 'g1f3', ply: 3 })
    expect(nf3.fen).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2')
    expect(nf3.parent?.san).toBe('e5')
  })

  it('shares common starts and branches where lines differ', () => {
    const tree = new RepertoireTree('white')
    expect(tree.addLine(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])).toMatchObject({ added: 5, existing: 0 })
    expect(tree.addLine(['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5'])).toMatchObject({
      added: 2,
      existing: 3
    })
    expect(tree.addLine(['e4', 'c5', 'Nf3'])).toMatchObject({ added: 2, existing: 1 })

    expect(tree.size).toBe(9)
    expect(tree.nodeAt(['e4', 'e5', 'Nf3'])!.children.map((c) => c.san)).toEqual(['Nc6', 'Nf6'])
    expect(keys(tree)).toEqual(['e4 e5 Nf3 Nc6 Bb5', 'e4 e5 Nf3 Nf6 Nxe5', 'e4 c5 Nf3'])
  })

  it('does not duplicate a line added twice, or a prefix of an existing line', () => {
    const tree = new RepertoireTree('white')
    tree.addLine(['d4', 'd5', 'c4'])
    expect(tree.addLine(['d4', 'd5', 'c4'])).toMatchObject({ added: 0, existing: 3 })
    expect(tree.addLine(['d4', 'd5'])).toMatchObject({ added: 0, existing: 2 })
    expect(keys(tree)).toEqual(['d4 d5 c4'])
  })

  it('stores SAN in the canonical form chess.js writes', () => {
    const tree = new RepertoireTree('white')
    tree.addLine(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7'])
    expect(keys(tree)).toEqual(['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'])
    // Adding it again with the check mark merges into the same node.
    expect(tree.addLine(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'])).toMatchObject({
      added: 0
    })
  })

  it('records promotions in UCI', () => {
    const tree = new RepertoireTree('white', '8/4P3/8/8/8/8/k7/4K3 w - - 0 1')
    tree.addLine(['e8=Q'])
    expect(tree.root.children[0]).toMatchObject({ san: 'e8=Q', uci: 'e7e8q' })
  })

  it('rejects an illegal move and leaves the tree unchanged', () => {
    const tree = new RepertoireTree('white')
    tree.addLine(['e4', 'e5'])
    let error: unknown
    try {
      tree.addLine(['e4', 'e5', 'Nf3', 'Ke7', 'Ke2', 'Bb4'])
    } catch (e) {
      error = e
    }
    expect(error).toBeInstanceOf(IllegalMoveError)
    expect(error).toMatchObject({ ply: 6, san: 'Bb4', message: 'Illegal move 3... Bb4' })
    expect(keys(tree)).toEqual(['e4 e5'])
  })

  it('keeps the first annotation and reports a conflicting one', () => {
    const tree = new RepertoireTree('white')
    tree.addLine([{ san: 'e4', annotation: 'Best by test.' }, 'e5'])
    tree.addLine(['e4', { san: 'c5', annotation: 'The Sicilian.' }])
    const result = tree.addLine([{ san: 'e4', annotation: 'Something else.' }, 'e5'])

    expect(tree.root.children[0].annotation).toBe('Best by test.')
    expect(tree.nodeAt(['e4', 'c5'])!.annotation).toBe('The Sicilian.')
    expect(result.annotationConflicts).toEqual([
      { key: 'e4', kept: 'Best by test.', ignored: 'Something else.' }
    ])
  })

  it('fills in an annotation on a move that had none', () => {
    const tree = new RepertoireTree('white')
    tree.addLine(['d4', 'Nf6'])
    tree.addLine([{ san: 'd4', annotation: 'Queen pawn.' }, 'Nf6'])
    expect(tree.root.children[0].annotation).toBe('Queen pawn.')
  })

  it("knows whose turn it is for the user's colour", () => {
    const white = new RepertoireTree('white')
    const black = new RepertoireTree('black')
    white.addLine(['e4', 'e5'])
    black.addLine(['e4', 'e5'])
    expect(white.isUserToMove(white.root)).toBe(true)
    expect(white.isUserToMove(white.nodeAt(['e4'])!)).toBe(false)
    expect(black.isUserToMove(black.nodeAt(['e4'])!)).toBe(true)
  })

  it('finds paths and missing nodes', () => {
    const tree = new RepertoireTree('black')
    tree.addLine(['d4', 'Nf6', 'c4', 'e6'])
    const leaf = tree.nodeAt(['d4', 'Nf6', 'c4', 'e6'])!
    expect(tree.path(leaf).map((n) => n.san)).toEqual(['d4', 'Nf6', 'c4', 'e6'])
    expect(tree.path(tree.root)).toEqual([])
    expect(tree.nodeAt(['d4', 'd5'])).toBeUndefined()
    expect(tree.nodeAt([])).toBe(tree.root)
  })
})

describe('moveLabel', () => {
  it('numbers White and Black moves the way PGN does', () => {
    expect(moveLabel(1, 'e4')).toBe('1. e4')
    expect(moveLabel(2, 'e5')).toBe('1... e5')
    expect(moveLabel(10, 'd6')).toBe('5... d6')
  })
})
