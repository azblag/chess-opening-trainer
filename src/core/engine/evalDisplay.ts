// What the eval bar and the panel show, given the game state and the engine's latest eval.

import type { GameStatus } from '../game'
import { compactScore, formatScore, whiteShare, type Score } from './uci'

export interface EvalDisplay {
  /** White's share of the bar, 0 to 1. */
  share: number
  /** Short form for the bar. */
  barLabel: string
  /** Long form for the panel. */
  text: string
  depth?: number
  /** The eval belongs to an earlier position; a new one is on its way. */
  stale: boolean
}

export interface EvalSample {
  fen: string
  score: Score
  depth: number
}

export function evalDisplay(
  status: GameStatus,
  fen: string,
  sample: EvalSample | null
): EvalDisplay | null {
  if (status.kind === 'checkmate') {
    const result = status.winner === 'white' ? '1-0' : '0-1'
    return {
      share: status.winner === 'white' ? 1 : 0,
      barLabel: result,
      text: result,
      stale: false
    }
  }
  if (status.kind === 'draw') return { share: 0.5, barLabel: '½', text: '½-½', stale: false }
  if (!sample) return null
  return {
    share: whiteShare(sample.score),
    barLabel: compactScore(sample.score),
    text: formatScore(sample.score),
    depth: sample.depth,
    stale: sample.fen !== fen
  }
}
