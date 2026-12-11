// A drill: the user plays their side of a repertoire, the bot answers with book moves,
// and a move outside the book is judged (see judge/moveJudge) before the user retries.
// The state is immutable; each step returns a new one.

import { Chess } from 'chess.js'
import type { Judgement } from '../judge/moveJudge'
import type { RepertoireNode, RepertoireTree } from '../repertoire/RepertoireTree'

export type DrillPhase =
  /** The user is to play a book move. */
  | 'user'
  /** An off-book move is being judged by the engine; the board waits. */
  | 'judging'
  /** The bot is to reply. */
  | 'bot'
  /** The line has ended. */
  | 'done'

export type DrillFeedback =
  | { kind: 'correct'; san: string }
  | { kind: 'judging'; san: string }
  /** Off-book, but about as good as the book move: not a mistake. */
  | { kind: 'playable'; san: string; bookSans: string[] }
  /** Off-book and worse. The drop and refutation are there when the engine judged it. */
  | { kind: 'wrong'; san: string; lossCp?: number; refutation?: string }
  | { kind: 'hint'; sans: string[] }
  | null

export interface DrillState {
  node: RepertoireNode
  phase: DrillPhase
  /** Wrong moves plus hints taken (playable off-book moves don't count). */
  mistakes: number
  feedback: DrillFeedback
  /** The book moves to show as arrows after a hint, until the user moves. */
  hint: RepertoireNode[]
}

export interface UserMove {
  from: string
  to: string
  promotion?: string
}

function phaseAt(tree: RepertoireTree, node: RepertoireNode): DrillPhase {
  if (node.children.length === 0) return 'done'
  return tree.isUserToMove(node) ? 'user' : 'bot'
}

/** Starts at the root. When the user plays Black, the bot moves first. */
export function startDrill(tree: RepertoireTree): DrillState {
  return { node: tree.root, phase: phaseAt(tree, tree.root), mistakes: 0, feedback: null, hint: [] }
}

/**
 * Checks the user's move against the book. Any book move counts, so a repertoire with
 * two moves for the user at one position accepts both. A move outside the book moves
 * to the 'judging' phase until resolveJudgement. Illegal moves change nothing.
 */
export function playUserMove(tree: RepertoireTree, state: DrillState, move: UserMove): DrillState {
  if (state.phase !== 'user') return state
  let san: string
  try {
    san = new Chess(state.node.fen).move(move).san
  } catch {
    return state
  }

  const next = tree.child(state.node, san)
  if (!next) {
    return { ...state, phase: 'judging', feedback: { kind: 'judging', san }, hint: [] }
  }
  return {
    ...state,
    node: next,
    phase: phaseAt(tree, next),
    feedback: { kind: 'correct', san },
    hint: []
  }
}

/** Applies the judge's verdict on the off-book move; the user then tries again. */
export function resolveJudgement(state: DrillState, judgement: Judgement): DrillState {
  if (state.phase !== 'judging') return state
  if (judgement.kind === 'playable') {
    return {
      ...state,
      phase: 'user',
      feedback: { kind: 'playable', san: judgement.san, bookSans: judgement.bookSans }
    }
  }
  return {
    ...state,
    phase: 'user',
    mistakes: state.mistakes + 1,
    feedback:
      judgement.kind === 'mistake'
        ? {
            kind: 'wrong',
            san: judgement.san,
            lossCp: judgement.lossCp,
            ...(judgement.refutation ? { refutation: judgement.refutation } : {})
          }
        : { kind: 'wrong', san: judgement.san }
  }
}

/** Plays the bot's chosen book reply. */
export function playBotMove(tree: RepertoireTree, state: DrillState, san: string): DrillState {
  if (state.phase !== 'bot') return state
  const next = tree.child(state.node, san)
  if (!next) throw new Error(`${san} is not a book reply here`)
  return { ...state, node: next, phase: phaseAt(tree, next) }
}

/** Shows the book move(s) for the user's turn. Counts as a mistake, once per position. */
export function showHint(state: DrillState): DrillState {
  if (state.phase !== 'user' || state.hint.length > 0) return state
  const hint = state.node.children
  return {
    ...state,
    mistakes: state.mistakes + 1,
    feedback: { kind: 'hint', sans: hint.map((n) => n.san ?? '') },
    hint
  }
}

/**
 * The position undo goes back to: the user's turn before the current one. From the
 * user's turn that takes back their move and the bot's reply; while the bot is to
 * reply (or the line is done) only the user's move.
 */
function undoTarget(tree: RepertoireTree, state: DrillState): RepertoireNode | null {
  if (state.phase === 'judging') return null
  for (let n = state.node.parent; n; n = n.parent) {
    if (tree.isUserToMove(n)) return n
  }
  return null
}

export function canUndo(tree: RepertoireTree, state: DrillState): boolean {
  return undoTarget(tree, state) !== null
}

/**
 * Takes back the last move pair. Mistakes stay counted, so undo is for exploring, not
 * for clearing a miss. Not while a move is being judged.
 */
export function undoMove(tree: RepertoireTree, state: DrillState): DrillState {
  const target = undoTarget(tree, state)
  if (!target) return state
  return { ...state, node: target, phase: 'user', feedback: null, hint: [] }
}

/** The moves played so far, in SAN. */
export function drillMoves(tree: RepertoireTree, state: DrillState): string[] {
  return tree.path(state.node).map((n) => n.san ?? '')
}
