import { describe, expect, it } from 'vitest'
import { treeFromMoves } from './fromMoves'
import { IllegalMoveError, RepertoireTree } from './RepertoireTree'

describe('treeFromMoves', () => {
  it('rebuilds the tree, branches and annotations included', () => {
    const { tree, nodeIds } = treeFromMoves('black', 10, [
      { id: 11, parentId: 10, san: 'e4', annotation: null },
      { id: 12, parentId: 11, san: 'c5', annotation: 'The Sicilian.' },
      { id: 13, parentId: 11, san: 'e5', annotation: null },
      { id: 14, parentId: 12, san: 'Nf3', annotation: null }
    ])
    expect(tree.color).toBe('black')
    expect(tree.lines().map((l) => l.key)).toEqual(['e4 c5 Nf3', 'e4 e5'])
    const c5 = tree.nodeAt(['e4', 'c5'])!
    expect(c5.annotation).toBe('The Sicilian.')
    expect(nodeIds.get(c5)).toBe(12)
  })

  it('fails on a move whose parent is missing', () => {
    expect(() =>
      treeFromMoves('white', 1, [{ id: 3, parentId: 2, san: 'e5', annotation: null }])
    ).toThrow(/no parent 2/)
  })

  it('fails on an illegal stored move', () => {
    expect(() =>
      treeFromMoves('white', 1, [{ id: 2, parentId: 1, san: 'e5', annotation: null }])
    ).toThrow(IllegalMoveError)
  })
})

describe('RepertoireTree.addMove', () => {
  it('returns the existing node for a move already there', () => {
    const tree = new RepertoireTree('white')
    const first = tree.addMove(tree.root, 'Nf3')
    expect(tree.addMove(tree.root, 'Nf3')).toBe(first)
    expect(tree.root.children).toHaveLength(1)
    expect(first).toMatchObject({ uci: 'g1f3', ply: 1 })
  })
})
