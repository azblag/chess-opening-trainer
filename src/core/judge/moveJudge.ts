// Judges a move that isn't in the book: is it about as good as the book move
// ("playable, not your line"), or a real mistake? The engine decides; without one, an
// off-book move is simply wrong.

import { Chess } from 'chess.js'
import type { Score } from '../engine/uci'
import type { RepertoireNode } from '../repertoire/RepertoireTree'

/** The engine calls the judge needs. EngineService fits this shape. */
export interface Analyzer {
  analyze(
    fen: string,
    options: { movetime: number; searchMoves: string[] }
  ): Promise<{ bestmove: string | null; score?: Score; pv: string[] }>
}

export type Judgement =
  /** About as good as the book move: shown, not counted as a mistake. */
  | { kind: 'playable'; san: string; bookSans: string[]; lossCp: number }
  /** Clearly worse than the book move. */
  | {
      kind: 'mistake'
      san: string
      bookSans: string[]
      lossCp: number
      /** The opponent's best answer to the move, in SAN. */
      refutation?: string
    }
  /** The engine couldn't judge it, so it counts as a plain wrong move. */
  | { kind: 'unjudged'; san: string; bookSans: string[] }

export interface JudgeOptions {
  /** How far below the book move (in centipawns) still counts as playable. */
  thresholdCp: number
  /** Time for each of the two searches. */
  movetime: number
}

export const DEFAULT_JUDGE: JudgeOptions = { thresholdCp: 30, movetime: 200 }

/** A score as centipawns for comparing; mates count as huge, sooner ones bigger. */
export function scoreToCp(score: Score): number {
  if (score.kind === 'cp') return score.value
  return score.value > 0 ? 100_000 - score.value * 100 : -100_000 - score.value * 100
}

function uciOf(move: { from: string; to: string; promotion?: string }): string {
  return move.from + move.to + (move.promotion ?? '')
}

/**
 * Judges `san`, played at `node`, against the book moves there. Runs two searches from
 * the position before the move: one limited to the played move, one to the book moves.
 */
export async function judgeMove(
  node: RepertoireNode,
  san: string,
  analyzer: Analyzer,
  options: JudgeOptions = DEFAULT_JUDGE
): Promise<Judgement> {
  const book = node.children
  const bookSans = book.map((n) => n.san ?? '')
  const unjudged: Judgement = { kind: 'unjudged', san, bookSans }

  const chess = new Chess(node.fen)
  let played
  try {
    played = chess.move(san)
  } catch {
    return unjudged
  }
  if (book.length === 0) return unjudged

  try {
    const playedResult = await analyzer.analyze(node.fen, {
      movetime: options.movetime,
      searchMoves: [uciOf(played)]
    })
    const bookResult = await analyzer.analyze(node.fen, {
      movetime: options.movetime,
      searchMoves: book.map((n) => n.uci ?? '')
    })
    if (!playedResult.score || !bookResult.score) return unjudged

    // Scores are from White's view; turn them to the mover's.
    const sign = node.fen.split(' ')[1] === 'w' ? 1 : -1
    const lossCp = Math.max(
      0,
      sign * scoreToCp(bookResult.score) - sign * scoreToCp(playedResult.score)
    )
    if (lossCp <= options.thresholdCp) {
      return { kind: 'playable', san: played.san, bookSans, lossCp }
    }

    // The principal variation starts with the played move; its reply is the refutation.
    const replyUci = playedResult.pv[0] === uciOf(played) ? playedResult.pv[1] : undefined
    let refutation: string | undefined
    if (replyUci) {
      try {
        refutation = chess.move({
          from: replyUci.slice(0, 2),
          to: replyUci.slice(2, 4),
          promotion: replyUci[4]
        }).san
      } catch {
        refutation = undefined
      }
    }
    return {
      kind: 'mistake',
      san: played.san,
      bookSans,
      lossCp,
      ...(refutation ? { refutation } : {})
    }
  } catch {
    // Engine down, crashed, timed out or cancelled: fall back to book-only.
    return unjudged
  }
}
