import { describe, expect, it } from 'vitest'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import {
  chooseReply,
  drillMoves,
  playBotMove,
  playUserMove,
  showHint,
  startDrill,
  type DrillState
} from './drill'

function whiteTree(): RepertoireTree {
  const tree = new RepertoireTree('white')
  tree.addLine(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])
  tree.addLine(['e4', 'c5', 'Nf3'])
  return tree
}

function blackTree(): RepertoireTree {
  const tree = new RepertoireTree('black')
  tree.addLine(['e4', 'c5', 'Nf3', 'd6'])
  tree.addLine(['d4', 'Nf6'])
  // Two moves for the user at one position: both count as book.
  tree.addLine(['e4', 'e5'])
  return tree
}

describe('a drill as White', () => {
  it('starts on the user’s turn', () => {
    const state = startDrill(whiteTree())
    expect(state).toMatchObject({ phase: 'user', mistakes: 0, feedback: null })
  })

  it('accepts a book move and hands over to the bot', () => {
    const tree = whiteTree()
    const state = playUserMove(tree, startDrill(tree), { from: 'e2', to: 'e4' })
    expect(state.phase).toBe('bot')
    expect(state.feedback).toEqual({ kind: 'correct', san: 'e4' })
    expect(drillMoves(tree, state)).toEqual(['e4'])
  })

  it('rejects a move outside the book, stays put and counts a mistake', () => {
    const tree = whiteTree()
    const start = startDrill(tree)
    const state = playUserMove(tree, start, { from: 'd2', to: 'd4' })
    expect(state.node).toBe(start.node)
    expect(state).toMatchObject({
      phase: 'user',
      mistakes: 1,
      feedback: { kind: 'wrong', san: 'd4' }
    })
  })

  it('ignores illegal moves and moves made out of turn', () => {
    const tree = whiteTree()
    const start = startDrill(tree)
    expect(playUserMove(tree, start, { from: 'e2', to: 'e5' })).toBe(start)
    const botTurn = playUserMove(tree, start, { from: 'e2', to: 'e4' })
    expect(playUserMove(tree, botTurn, { from: 'e7', to: 'e5' })).toBe(botTurn)
  })

  it('runs a full line to the end', () => {
    const tree = whiteTree()
    let state: DrillState = startDrill(tree)
    state = playUserMove(tree, state, { from: 'e2', to: 'e4' })
    state = playBotMove(tree, state, 'e5')
    expect(state.phase).toBe('user')
    state = playUserMove(tree, state, { from: 'g1', to: 'f3' })
    state = playBotMove(tree, state, 'Nc6')
    state = playUserMove(tree, state, { from: 'f1', to: 'c4' })
    expect(state.phase).toBe('done')
    expect(drillMoves(tree, state)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])
    expect(state.mistakes).toBe(0)
  })

  it('refuses a bot move that is not in the book', () => {
    const tree = whiteTree()
    const state = playUserMove(tree, startDrill(tree), { from: 'e2', to: 'e4' })
    expect(() => playBotMove(tree, state, 'd5')).toThrow(/not a book reply/)
  })
})

describe('a drill as Black', () => {
  it('starts with the bot’s move', () => {
    expect(startDrill(blackTree()).phase).toBe('bot')
  })

  it('accepts either of two book moves for the user', () => {
    const tree = blackTree()
    const afterE4 = playBotMove(tree, startDrill(tree), 'e4')
    expect(playUserMove(tree, afterE4, { from: 'c7', to: 'c5' }).feedback?.kind).toBe('correct')
    expect(playUserMove(tree, afterE4, { from: 'e7', to: 'e5' }).feedback?.kind).toBe('correct')
    expect(playUserMove(tree, afterE4, { from: 'd7', to: 'd5' }).feedback?.kind).toBe('wrong')
  })
})

describe('hints', () => {
  it('shows every book move, counts once, and clears on the next move', () => {
    const tree = blackTree()
    const afterE4 = playBotMove(tree, startDrill(tree), 'e4')
    const hinted = showHint(afterE4)
    expect(hinted.feedback).toEqual({ kind: 'hint', sans: ['c5', 'e5'] })
    expect(hinted.hint.map((n) => n.uci)).toEqual(['c7c5', 'e7e5'])
    expect(hinted.mistakes).toBe(1)
    expect(showHint(hinted)).toBe(hinted)

    const moved = playUserMove(tree, hinted, { from: 'c7', to: 'c5' })
    expect(moved.hint).toEqual([])
    expect(moved.mistakes).toBe(1)
  })

  it('does nothing on the bot’s turn', () => {
    const tree = blackTree()
    const start = startDrill(tree)
    expect(showHint(start)).toBe(start)
  })
})

describe('chooseReply', () => {
  it('picks among the book replies', () => {
    const tree = whiteTree()
    const afterE4 = tree.nodeAt(['e4'])!
    expect(chooseReply(afterE4, () => 0)).toBe('e5')
    expect(chooseReply(afterE4, () => 0.99)).toBe('c5')
    expect(chooseReply(afterE4, () => 1)).toBe('c5')
  })

  it('throws at a leaf', () => {
    const tree = whiteTree()
    expect(() => chooseReply(tree.nodeAt(['e4', 'c5', 'Nf3'])!)).toThrow()
  })
})
