import type { Chess, Square } from 'chess.js'

// Helpers between chess.js (rules) and the board UI. No DOM or chessground imports,
// so they're unit-tested on their own.

export type Color = 'white' | 'black'

export type DrawReason =
  'stalemate' | 'insufficient material' | 'threefold repetition' | 'fifty-move rule'

export type GameStatus =
  | { kind: 'playing'; turn: Color }
  | { kind: 'check'; turn: Color }
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'draw'; reason: DrawReason }

export interface MoveCell {
  san: string
  /** Index into the game's move history (0 = White's first move). */
  ply: number
}

export interface MoveRow {
  number: number
  white?: MoveCell
  black?: MoveCell
}

/** Legal destination squares for each piece of the side to move, in the board's format. */
export function legalDests(chess: Chess): Map<string, string[]> {
  const dests = new Map<string, string[]>()
  for (const move of chess.moves({ verbose: true })) {
    const list = dests.get(move.from) ?? []
    // A promotion appears once per piece type; the board needs the square once.
    if (!list.includes(move.to)) list.push(move.to)
    dests.set(move.from, list)
  }
  return dests
}

export function turnColor(chess: Chess): Color {
  return chess.turn() === 'w' ? 'white' : 'black'
}

export function isPromotionMove(chess: Chess, from: string, to: string): boolean {
  return chess
    .moves({ square: from as Square, verbose: true })
    .some((move) => move.to === to && move.promotion !== undefined)
}

export function gameStatus(chess: Chess): GameStatus {
  const turn = turnColor(chess)
  if (chess.isCheckmate())
    return { kind: 'checkmate', winner: turn === 'white' ? 'black' : 'white' }
  if (chess.isStalemate()) return { kind: 'draw', reason: 'stalemate' }
  if (chess.isInsufficientMaterial()) return { kind: 'draw', reason: 'insufficient material' }
  if (chess.isThreefoldRepetition()) return { kind: 'draw', reason: 'threefold repetition' }
  if (chess.isDrawByFiftyMoves()) return { kind: 'draw', reason: 'fifty-move rule' }
  if (chess.isCheck()) return { kind: 'check', turn }
  return { kind: 'playing', turn }
}

/** Groups a SAN history into numbered rows, like a printed score sheet. */
export function toMoveRows(sans: readonly string[]): MoveRow[] {
  const rows: MoveRow[] = []
  sans.forEach((san, ply) => {
    if (ply % 2 === 0) rows.push({ number: ply / 2 + 1, white: { san, ply } })
    else rows[rows.length - 1].black = { san, ply }
  })
  return rows
}
