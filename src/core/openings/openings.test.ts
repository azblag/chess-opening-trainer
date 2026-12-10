import { describe, expect, it } from 'vitest'
import { parseMovetext } from '../repertoire/movetext'
import { RepertoireTree, type RepertoireNode } from '../repertoire/RepertoireTree'
import { buildOpeningTree, curatedOpenings } from './index'
import { italianGame } from './italian-game'

// Checks every curated opening, so new ones (task 18) are covered automatically.
describe.each(curatedOpenings.map((o) => [o.name, o] as const))('%s', (_name, opening) => {
  it('builds with every move legal', () => {
    expect(() => buildOpeningTree(opening)).not.toThrow()
  })

  it('has no line that duplicates or is a prefix of another', () => {
    const tree = buildOpeningTree(opening)
    expect(tree.lines()).toHaveLength(opening.lines.length)
  })

  it('ends every line on a move by the user, so a drill ends with their answer', () => {
    const tree = buildOpeningTree(opening)
    for (const line of tree.lines()) {
      const leaf = line.nodes.at(-1)!
      expect(tree.isUserToMove(leaf), line.key).toBe(false)
    }
  })

  it('answers each position one way, so the drill always wants the same move', () => {
    const tree = buildOpeningTree(opening)
    const walk = (node: RepertoireNode): void => {
      if (tree.isUserToMove(node)) {
        expect(
          node.children.length,
          tree
            .path(node)
            .map((n) => n.san)
            .join(' ')
        ).toBeLessThanOrEqual(1)
      }
      node.children.forEach(walk)
    }
    walk(tree.root)
  })

  it('has a note on most lines, and lines 4 to 12 moves deep', () => {
    const tree = buildOpeningTree(opening)
    for (const line of tree.lines()) {
      const fullMoves = Math.ceil(line.nodes.length / 2)
      expect(fullMoves, line.key).toBeGreaterThanOrEqual(4)
      expect(fullMoves, line.key).toBeLessThanOrEqual(12)
    }
    const annotated = tree.lines().filter((l) => l.nodes.some((n) => n.annotation))
    expect(annotated.length).toBe(tree.lines().length)
  })

  it('never annotates the same move two different ways', () => {
    const tree = new RepertoireTree(opening.color)
    const conflicts = opening.lines.flatMap(
      (text) => tree.addLine(parseMovetext(text)).annotationConflicts
    )
    expect(conflicts).toEqual([])
  })

  it('has a unique id', () => {
    expect(curatedOpenings.filter((o) => o.id === opening.id)).toHaveLength(1)
  })
})

describe('Italian Game', () => {
  const tree = buildOpeningTree(italianGame)

  it('enumerates the expected lines', () => {
    expect(tree.lines().map((l) => l.key)).toEqual([
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
      'e4 e5 Nf3 Nc6 Bc4 Be7 d4 d6 d5 Nb8 Bd3 Nf6 c4',
      'e4 e5 Nf3 Nc6 Bc4 Be7 d4 exd4 Nxd4 d6 Nc3 Nf6 O-O'
    ])
  })

  it('branches on Black’s third move, then again in the Hungarian', () => {
    const afterBc4 = tree.nodeAt(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])!
    expect(afterBc4.children.map((c) => c.san)).toEqual(['Bc5', 'Nf6', 'Be7'])
    expect(tree.nodeAt(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7', 'd4'])!.children).toHaveLength(2)
    // 17 moves in line 1, then 8, 8 and 6 new ones after the shared starts.
    expect(tree.size).toBe(39)
  })

  it('carries the annotations', () => {
    expect(tree.nodeAt(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])!.annotation).toMatch(/f7/)
  })
})

describe('the curated set', () => {
  it('has 10 to 15 openings, for both colors', () => {
    expect(curatedOpenings.length).toBeGreaterThanOrEqual(10)
    expect(curatedOpenings.length).toBeLessThanOrEqual(15)
    expect(curatedOpenings.filter((o) => o.color === 'white').length).toBeGreaterThanOrEqual(4)
    expect(curatedOpenings.filter((o) => o.color === 'black').length).toBeGreaterThanOrEqual(4)
  })
})
