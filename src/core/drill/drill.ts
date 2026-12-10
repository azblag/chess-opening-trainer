// A strict drill: the user plays their side of a repertoire, the bot answers with book
// moves, and anything not in the book is rejected so the user tries again.
// The state is immutable; each step returns a new one.

import { Chess } from 'chess.js'
import type { RepertoireNode, RepertoireTree } from '../repertoire/RepertoireTree'

export type DrillPhase =
  /** The user is to play a book move. */
  | 'user'
  /** The bot is to reply. */
  | 'bot'
  /** The line has ended. */
  | 'done'

export type DrillFeedback =
  | { kind: 'correct'; san: string }
  | { kind: 'wrong'; san: string }
  | { kind: 'hint'; sans: string[] }
  | null

export interface DrillState {
  node: RepertoireNode
  phase: DrillPhase
  /** Wrong moves plus hints taken. */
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
 * two moves for the user at one position accepts both. Illegal moves change nothing.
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
    return { ...state, mistakes: state.mistakes + 1, feedback: { kind: 'wrong', san }, hint: [] }
  }
  return {
    ...state,
    node: next,
    phase: phaseAt(tree, next),
    feedback: { kind: 'correct', san },
    hint: []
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
 * Picks the bot's reply among the book moves. Uniform for now; the scheduler (task 11)
 * will prefer the user's weakest or most overdue branch.
 */
export function chooseReply(node: RepertoireNode, random: () => number = Math.random): string {
  const options = node.children
  if (options.length === 0) throw new Error('No book reply to choose from')
  const pick = options[Math.min(options.length - 1, Math.floor(random() * options.length))]
  return pick.san ?? ''
}

/** The moves played so far, in SAN. */
export function drillMoves(tree: RepertoireTree, state: DrillState): string[] {
  return tree.path(state.node).map((n) => n.san ?? '')
}
