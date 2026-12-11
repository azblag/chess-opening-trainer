import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { buildOpeningTree, curatedOpenings } from '.'
import { traps, trapsAt, type Trap } from './traps'

const trees = curatedOpenings.map((o) => ({ opening: o, tree: buildOpeningTree(o) }))

/** The openings where the trap's position is in the book with the bot to move. */
function openingsWith(trap: Trap): string[] {
  return trees
    .filter(({ tree }) => {
      const node = tree.nodeAt(trap.after.split(' '))
      return node && !tree.isUserToMove(node)
    })
    .map(({ opening }) => opening.id)
}

describe('traps', () => {
  it.each(traps.map((t) => [`${t.after} … ${t.reply}`, t] as const))(
    '%s is legal, named and annotated',
    (_, trap) => {
      const chess = new Chess()
      for (const san of trap.after.split(' ')) chess.move(san)
      expect(() => chess.move(trap.reply)).not.toThrow()
      expect(trap.name.trim()).not.toBe('')
      expect(trap.note).toMatch(/[.!)]$/)
    }
  )

  it.each(traps.map((t) => [`${t.after} … ${t.reply}`, t] as const))(
    '%s follows a book line, then leaves it',
    (_, trap) => {
      const ids = openingsWith(trap)
      expect(ids, 'an opening that reaches it with the bot to move').not.toEqual([])
      for (const { opening, tree } of trees) {
        if (!ids.includes(opening.id)) continue
        const node = tree.nodeAt(trap.after.split(' '))!
        expect(node.children.map((c) => c.san)).not.toContain(trap.reply)
      }
    }
  )

  it('gives every bundled opening one to three traps', () => {
    for (const { opening } of trees) {
      const count = traps.filter((t) => openingsWith(t).includes(opening.id)).length
      expect(count, opening.id).toBeGreaterThanOrEqual(1)
      expect(count, opening.id).toBeLessThanOrEqual(3)
    }
  })

  it('has no repeats', () => {
    const keys = traps.map((t) => `${t.after}|${t.reply}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('finds the traps for a position', () => {
    expect(trapsAt(['e4', 'e5', 'Nf3']).map((t) => t.reply)).toEqual(['f6', 'd5'])
    expect(trapsAt([])).toEqual([])
  })
})
