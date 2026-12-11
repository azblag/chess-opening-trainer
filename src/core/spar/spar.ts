// Spar mode: when the book line ends, play on against the engine for a set number of
// the user's moves. Immutable state; each step returns a new one.

import { Chess } from 'chess.js'
import { gameStatus, type Color, type GameStatus } from '../game'

export interface SparMove {
  san: string
  uci: string
  /** Position after the move. */
  fen: string
  by: 'user' | 'bot'
}

export type SparEnd =
  /** The user played all their spar moves. */
  | { kind: 'limit' }
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'draw'; reason: string }
  /** The user pressed End. */
  | { kind: 'ended' }
  /** The engine stopped working. */
  | { kind: 'engine' }

export type SparPhase = 'user' | 'bot' | 'over'

export interface SparState {
  /** Where the book ended. */
  startFen: string
  /** Every move from the start of the game up to the book's end, for repetition. */
  bookSans: readonly string[]
  userColor: Color
  moves: readonly SparMove[]
  /** User moves still to play; Infinity once the user plays the game to the end. */
  movesLeft: number
  phase: SparPhase
  end: SparEnd | null
}

/** Replays the whole game (book and spar) so repetition and the 50-move rule count. */
export function sparGame(state: Pick<SparState, 'bookSans' | 'moves'>): Chess {
  const chess = new Chess()
  for (const san of state.bookSans) chess.move(san)
  for (const move of state.moves) chess.move(move.san)
  return chess
}

function next(state: SparState, chess: Chess): SparState {
  const status: GameStatus = gameStatus(chess)
  if (status.kind === 'checkmate') {
    return { ...state, phase: 'over', end: { kind: 'checkmate', winner: status.winner } }
  }
  if (status.kind === 'draw') {
    return { ...state, phase: 'over', end: { kind: 'draw', reason: status.reason } }
  }
  if (state.movesLeft <= 0) return { ...state, phase: 'over', end: { kind: 'limit' } }
  const turn = chess.turn() === 'w' ? 'white' : 'black'
  return { ...state, phase: turn === state.userColor ? 'user' : 'bot', end: null }
}

/**
 * Starts a spar from the end of a book line. `bookSans` is the line from the start
 * position; `userMoves` how many moves the user plays before the spar stops.
 */
export function startSpar(
  bookSans: readonly string[],
  userColor: Color,
  userMoves: number
): SparState {
  const chess = new Chess()
  for (const san of bookSans) chess.move(san)
  const state: SparState = {
    startFen: chess.fen(),
    bookSans: [...bookSans],
    userColor,
    moves: [],
    movesLeft: Math.max(1, Math.floor(userMoves)),
    phase: 'user',
    end: null
  }
  return next(state, chess)
}

function play(
  state: SparState,
  by: 'user' | 'bot',
  move: string | { from: string; to: string; promotion?: string }
): SparState | null {
  const chess = sparGame(state)
  let played
  try {
    played = chess.move(move)
  } catch {
    return null
  }
  const sparMove: SparMove = {
    san: played.san,
    uci: played.from + played.to + (played.promotion ?? ''),
    fen: chess.fen(),
    by
  }
  return next(
    {
      ...state,
      moves: [...state.moves, sparMove],
      movesLeft: by === 'user' ? state.movesLeft - 1 : state.movesLeft
    },
    chess
  )
}

/** The user's move. Illegal or out-of-turn moves change nothing. */
export function playSparUserMove(
  state: SparState,
  move: { from: string; to: string; promotion?: string }
): SparState {
  if (state.phase !== 'user') return state
  return play(state, 'user', move) ?? state
}

/** The engine's move, in UCI form (as its bestmove). Throws if it isn't legal. */
export function playSparBotMove(state: SparState, uci: string): SparState {
  if (state.phase !== 'bot') return state
  const result = play(state, 'bot', {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci[4] ? { promotion: uci[4] } : {})
  })
  if (!result) throw new Error(`The engine played an illegal move: ${uci}`)
  return result
}

/** Stops the spar early: the user pressed End, or the engine stopped working. */
export function endSpar(state: SparState, kind: 'ended' | 'engine'): SparState {
  if (state.phase === 'over') return state
  return { ...state, phase: 'over', end: { kind } }
}

/**
 * After the move limit: lifts it, so the game goes on until mate, a draw, or End.
 * Any other state is returned as it is.
 */
export function playOn(state: SparState): SparState {
  if (state.end?.kind !== 'limit') return state
  return next({ ...state, movesLeft: Infinity }, sparGame(state))
}

/** The position now. */
export function sparFen(state: SparState): string {
  return state.moves.at(-1)?.fen ?? state.startFen
}

/** The PGN result: decided only by mate or a draw; a stopped game is unfinished. */
export function sparResult(state: Pick<SparState, 'end'>): '1-0' | '0-1' | '1/2-1/2' | '*' {
  if (state.end?.kind === 'checkmate') return state.end.winner === 'white' ? '1-0' : '0-1'
  if (state.end?.kind === 'draw') return '1/2-1/2'
  return '*'
}

/** The whole game, book and spar, as PGN with the players named. */
export function sparPgn(state: SparState, botElo: number, date: Date): string {
  const chess = sparGame(state)
  const bot = `Stockfish (${botElo})`
  chess.setHeader('Event', 'Spar')
  chess.setHeader('Date', date.toISOString().slice(0, 10).replaceAll('-', '.'))
  chess.setHeader('White', state.userColor === 'white' ? 'You' : bot)
  chess.setHeader('Black', state.userColor === 'black' ? 'You' : bot)
  chess.setHeader('Result', sparResult(state))
  return chess.pgn()
}

export function canUndoSpar(state: SparState): boolean {
  return state.moves.some((m) => m.by === 'user')
}

/**
 * Takes back the user's last move and any bot reply after it, and gives the move back.
 * Works after the spar ended too, which reopens it. The taken-back moves are gone, so
 * the saved game and its review hold only the moves that stand.
 */
export function undoSpar(state: SparState): SparState {
  const last = state.moves.findLastIndex((m) => m.by === 'user')
  if (last < 0) return state
  const kept = { ...state, moves: state.moves.slice(0, last), movesLeft: state.movesLeft + 1 }
  return next(kept, sparGame(kept))
}
