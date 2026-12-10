import { useCallback, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import {
  gameStatus,
  isPromotionMove,
  legalDests,
  turnColor,
  type Color,
  type GameStatus
} from '../../../core/game'

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export interface PlayedMove {
  from: string
  to: string
  promotion?: PromotionPiece
}

export interface ChessGame {
  fen: string
  sans: string[]
  turn: Color
  status: GameStatus
  dests: Map<string, string[]>
  lastMove?: [string, string]
  isPromotion(from: string, to: string): boolean
  /** Plays a move if it's legal. Returns whether it was played. */
  play(move: PlayedMove): boolean
  undo(): void
  reset(): void
}

/** A game played by hand. The list of moves is the state; the position is replayed from it. */
export function useChessGame(): ChessGame {
  const [moves, setMoves] = useState<PlayedMove[]>([])

  const chess = useMemo(() => {
    const c = new Chess()
    for (const m of moves) c.move(m)
    return c
  }, [moves])

  const derived = useMemo(() => {
    const history = chess.history({ verbose: true })
    const last = history.at(-1)
    const status = gameStatus(chess)
    const over = status.kind === 'checkmate' || status.kind === 'draw'
    return {
      fen: chess.fen(),
      sans: history.map((m) => m.san),
      turn: turnColor(chess),
      status,
      dests: over ? new Map<string, string[]>() : legalDests(chess),
      lastMove: last ? ([last.from, last.to] as [string, string]) : undefined
    }
  }, [chess])

  const isPromotion = useCallback(
    (from: string, to: string) => isPromotionMove(chess, from, to),
    [chess]
  )

  const play = useCallback(
    (move: PlayedMove) => {
      try {
        new Chess(chess.fen()).move(move) // throws if illegal
      } catch {
        return false
      }
      setMoves((prev) => [...prev, move])
      return true
    },
    [chess]
  )

  const undo = useCallback(() => setMoves((prev) => prev.slice(0, -1)), [])
  const reset = useCallback(() => setMoves([]), [])

  return { ...derived, isPromotion, play, undo, reset }
}
