// The post-game review: how much each of the user's moves lost against the engine's
// best, and whether that makes it an inaccuracy, a mistake or a blunder.

import { Chess } from 'chess.js'
import { gameStatus } from '../game'
import type { Score } from '../engine/uci'
import { scoreToCp } from '../judge/moveJudge'

export type Classification = 'inaccuracy' | 'mistake' | 'blunder'

/** The smallest loss, in centipawns, for each kind (the spec's 50 / 100 / 200). */
export const REVIEW_THRESHOLDS: Record<Classification, number> = {
  inaccuracy: 50,
  mistake: 100,
  blunder: 200
}

/**
 * Evals are capped at ten pawns either way before comparing. Past that the game is
 * decided: going from mate-in-3 to +9 still wins, and isn't a blunder.
 */
export const EVAL_CAP_CP = 1000

/** The annotation glyph for each kind, as printed after the move. */
export const MARK_GLYPH: Record<Classification, string> = {
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??'
}

/** The kind of a move that lost `lossCp`, or null if it's fine. */
export function classifyLoss(lossCp: number): Classification | null {
  if (lossCp >= REVIEW_THRESHOLDS.blunder) return 'blunder'
  if (lossCp >= REVIEW_THRESHOLDS.mistake) return 'mistake'
  if (lossCp >= REVIEW_THRESHOLDS.inaccuracy) return 'inaccuracy'
  return null
}

/** The engine calls the review needs. EngineService fits this shape. */
export interface ReviewAnalyzer {
  analyze(
    fen: string,
    options: { movetime: number; signal?: AbortSignal }
  ): Promise<{ bestmove: string | null; score?: Score }>
}

export interface ReviewMoveInput {
  san: string
  uci: string
  /** Position after the move. */
  fen: string
  by: 'user' | 'bot'
}

export interface ReviewedMove {
  /** Index into the reviewed moves. */
  index: number
  /** Ply in the whole game (0 = White's first move), for move numbers. */
  ply: number
  san: string
  uci: string
  /** The position the move was played in. */
  fenBefore: string
  /** Evals from the user's side, capped, in centipawns: best play before, and after the move. */
  before: number
  after: number
  lossCp: number
  kind: Classification | null
  /** The engine's choice in the same position, when it differs from the move played. */
  bestSan?: string
  bestUci?: string
}

export interface ReviewOptions {
  /** Time for each position's search. */
  movetime: number
  signal?: AbortSignal
  /** Called as positions are analysed. */
  onProgress?: (done: number, total: number) => void
}

export const DEFAULT_REVIEW: ReviewOptions = { movetime: 300 }

/** A position's eval from White's side, capped, and the engine's best move there. */
interface PositionEval {
  cp: number
  bestmove: string | null
}

const cap = (cp: number): number => Math.max(-EVAL_CAP_CP, Math.min(EVAL_CAP_CP, cp))

/** Finished positions need no engine: mate is the cap, a draw is level. */
function finishedEval(fen: string): PositionEval | null {
  const status = gameStatus(new Chess(fen))
  if (status.kind === 'checkmate') {
    return { cp: status.winner === 'white' ? EVAL_CAP_CP : -EVAL_CAP_CP, bestmove: null }
  }
  if (status.kind === 'draw') return { cp: 0, bestmove: null }
  return null
}

function sanOf(fen: string, uci: string): string | undefined {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      .san
  } catch {
    return undefined
  }
}

/**
 * Reviews the user's moves of a game that started at `startFen` (ply `firstPly`).
 * Each position around a user move is searched once. Rejects if the engine fails or the
 * signal aborts: a review with holes would be misleading.
 */
export async function reviewGame(
  game: {
    startFen: string
    firstPly: number
    userColor: 'white' | 'black'
    moves: readonly ReviewMoveInput[]
  },
  analyzer: ReviewAnalyzer,
  options: ReviewOptions = DEFAULT_REVIEW
): Promise<ReviewedMove[]> {
  const fens = [game.startFen, ...game.moves.map((m) => m.fen)]
  const userMoves = game.moves.flatMap((m, i) => (m.by === 'user' ? [i] : []))

  // The positions before and after each user move, in order.
  const needed = [...new Set(userMoves.flatMap((i) => [i, i + 1]))].sort((a, b) => a - b)
  const evals = new Map<number, PositionEval>()
  options.onProgress?.(0, needed.length)
  for (const [done, i] of needed.entries()) {
    if (options.signal?.aborted) throw new Error('Review cancelled')
    const fen = fens[i]
    let result = finishedEval(fen)
    if (!result) {
      const analysis = await analyzer.analyze(fen, {
        movetime: options.movetime,
        signal: options.signal
      })
      if (!analysis.score) throw new Error(`No score for ${fen}`)
      result = { cp: cap(scoreToCp(analysis.score)), bestmove: analysis.bestmove }
    }
    evals.set(i, result)
    options.onProgress?.(done + 1, needed.length)
  }

  const sign = game.userColor === 'white' ? 1 : -1
  return userMoves.map((i) => {
    const move = game.moves[i]
    const best = evals.get(i)!
    const before = sign * best.cp
    const after = sign * evals.get(i + 1)!.cp
    // The engine's own move loses nothing, whatever two separate searches say.
    const playedBest = best.bestmove === move.uci
    const lossCp = playedBest ? 0 : Math.max(0, before - after)
    const bestSan = !playedBest && best.bestmove ? sanOf(fens[i], best.bestmove) : undefined
    return {
      index: i,
      ply: game.firstPly + i,
      san: move.san,
      uci: move.uci,
      fenBefore: fens[i],
      before,
      after,
      lossCp,
      kind: classifyLoss(lossCp),
      ...(bestSan ? { bestSan, bestUci: best.bestmove! } : {})
    }
  })
}

/** "2 blunders, 1 mistake" for the flagged moves, or null if there are none. */
export function reviewSummary(moves: readonly ReviewedMove[]): string | null {
  const parts: string[] = []
  for (const kind of ['blunder', 'mistake', 'inaccuracy'] as const) {
    const n = moves.filter((m) => m.kind === kind).length
    if (n === 0) continue
    const plural = kind === 'inaccuracy' ? 'inaccuracies' : `${kind}s`
    parts.push(`${n} ${n === 1 ? kind : plural}`)
  }
  return parts.length ? parts.join(', ') : null
}
