import { describe, expect, it } from 'vitest'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import {
  canUndo,
  drillMoves,
  playBotMove,
  playUserMove,
  resolveJudgement,
  showHint,
  startDrill,
  undoMove,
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

  it('sends a move outside the book to the judge, staying put meanwhile', () => {
    const tree = whiteTree()
    const start = startDrill(tree)
    const state = playUserMove(tree, start, { from: 'd2', to: 'd4' })
    expect(state.node).toBe(start.node)
    expect(state).toMatchObject({
      phase: 'judging',
      mistakes: 0,
      feedback: { kind: 'judging', san: 'd4' }
    })
    // No moves while the judge works.
    expect(playUserMove(tree, state, { from: 'e2', to: 'e4' })).toBe(state)
  })

  it('lets a playable move go without a mistake', () => {
    const tree = whiteTree()
    const judging = playUserMove(tree, startDrill(tree), { from: 'd2', to: 'd4' })
    const state = resolveJudgement(judging, {
      kind: 'playable',
      san: 'd4',
      bookSans: ['e4'],
      lossCp: 10
    })
    expect(state).toMatchObject({
      phase: 'user',
      mistakes: 0,
      feedback: { kind: 'playable', san: 'd4', bookSans: ['e4'] }
    })
  })

  it('counts a judged mistake, with its drop and refutation', () => {
    const tree = whiteTree()
    const judging = playUserMove(tree, startDrill(tree), { from: 'g2', to: 'g4' })
    const state = resolveJudgement(judging, {
      kind: 'mistake',
      san: 'g4',
      bookSans: ['e4'],
      lossCp: 110,
      refutation: 'd5'
    })
    expect(state).toMatchObject({
      phase: 'user',
      mistakes: 1,
      feedback: { kind: 'wrong', san: 'g4', lossCp: 110, refutation: 'd5' }
    })
  })

  it('counts an unjudged move (engine down) as a plain wrong move', () => {
    const tree = whiteTree()
    const judging = playUserMove(tree, startDrill(tree), { from: 'd2', to: 'd4' })
    const state = resolveJudgement(judging, { kind: 'unjudged', san: 'd4', bookSans: ['e4'] })
    expect(state).toMatchObject({
      phase: 'user',
      mistakes: 1,
      feedback: { kind: 'wrong', san: 'd4' }
    })
    expect(resolveJudgement(state, { kind: 'unjudged', san: 'd4', bookSans: [] })).toBe(state)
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
    expect(playUserMove(tree, afterE4, { from: 'd7', to: 'd5' }).feedback?.kind).toBe('judging')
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

describe('undo', () => {
  function play(tree: RepertoireTree, ...moves: [string, string][]): DrillState {
    let state = startDrill(tree)
    for (const [from, to] of moves) {
      state = playUserMove(tree, state, { from, to })
      if (state.phase === 'bot') state = playBotMove(tree, state, state.node.children[0].san!)
    }
    return state
  }

  it('isn’t possible before the first move', () => {
    const tree = whiteTree()
    const start = startDrill(tree)
    expect(canUndo(tree, start)).toBe(false)
    expect(undoMove(tree, start)).toBe(start)
  })

  it('takes back the user’s move and the bot’s reply', () => {
    const tree = whiteTree()
    const state = play(tree, ['e2', 'e4'], ['g1', 'f3'])
    expect(drillMoves(tree, state)).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
    const undone = undoMove(tree, state)
    expect(drillMoves(tree, undone)).toEqual(['e4', 'e5'])
    expect(undone).toMatchObject({ phase: 'user', feedback: null, hint: [] })
    expect(drillMoves(tree, undoMove(tree, undone))).toEqual([])
  })

  it('takes back a move the bot hasn’t answered yet', () => {
    const tree = whiteTree()
    const state = playUserMove(tree, startDrill(tree), { from: 'e2', to: 'e4' })
    expect(state.phase).toBe('bot')
    expect(undoMove(tree, state)).toMatchObject({ node: tree.root, phase: 'user' })
  })

  it('keeps mistakes counted', () => {
    const tree = whiteTree()
    let state = play(tree, ['e2', 'e4'])
    state = resolveJudgement(playUserMove(tree, state, { from: 'a2', to: 'a3' }), {
      kind: 'unjudged',
      san: 'a3',
      bookSans: ['Nf3']
    })
    expect(state.mistakes).toBe(1)
    const undone = undoMove(tree, state)
    expect(undone.node).toBe(tree.root)
    expect(undone.mistakes).toBe(1)
  })

  it('waits while a move is judged', () => {
    const tree = whiteTree()
    const judging = playUserMove(tree, play(tree, ['e2', 'e4']), { from: 'a2', to: 'a3' })
    expect(canUndo(tree, judging)).toBe(false)
    expect(undoMove(tree, judging)).toBe(judging)
  })

  it('goes back into a finished line', () => {
    const tree = whiteTree()
    const done = play(tree, ['e2', 'e4'], ['g1', 'f3'], ['f1', 'c4'])
    expect(done.phase).toBe('done')
    expect(drillMoves(tree, undoMove(tree, done))).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
  })

  it('stops at the user’s first turn when the bot moves first', () => {
    const tree = blackTree()
    let state = startDrill(tree)
    state = playBotMove(tree, state, 'd4')
    expect(canUndo(tree, state)).toBe(false)
    state = playUserMove(tree, state, { from: 'g8', to: 'f6' })
    expect(state.phase).toBe('done')
    expect(drillMoves(tree, undoMove(tree, state))).toEqual(['d4'])
  })
})
