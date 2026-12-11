// The replies the user can make the bot play in a drill ("You choose"): the book's, and
// the engine's best moves outside the book. Traps join them in task 24.

import { Chess } from 'chess.js'
import type { Color } from '../game'
import type { SearchInfo } from '../engine/uci'
import { scoreToCp } from '../judge/moveJudge'
import { EVAL_CAP_CP } from '../review/reviewClassifier'

export interface EngineReply {
  san: string
  uci: string
  /** The eval after this reply, from the user's side, capped (centipawns). */
  evalCp: number
}

export interface EngineReplies {
  /** The eval with the opponent's best reply, from the user's side: the baseline. */
  bestCp: number
  replies: EngineReply[]
}

/** How far below the engine's best reply a reply may be and still be offered. */
export const MAX_REPLY_DROP_CP = 200
/** Engine replies offered at most. */
export const MAX_ENGINE_REPLIES = 3

const cap = (cp: number): number => Math.max(-EVAL_CAP_CP, Math.min(EVAL_CAP_CP, cp))

/**
 * The engine's best replies outside the book, from a multi-line search of `fen` (the
 * opponent to move). Replies that lose outright (more than MAX_REPLY_DROP_CP below the
 * best) are left out.
 */
export function engineReplies(
  fen: string,
  lines: readonly SearchInfo[],
  bookUcis: readonly string[],
  userColor: Color
): EngineReplies | null {
  const sign = userColor === 'white' ? 1 : -1
  const scored = lines
    .filter((l) => l.pv.length > 0)
    .map((l) => ({ uci: l.pv[0], cp: sign * cap(scoreToCp(l.score)) }))
  if (scored.length === 0) return null
  // The opponent's best is the user's lowest eval.
  const bestCp = Math.min(...scored.map((l) => l.cp))
  const replies: EngineReply[] = []
  for (const line of [...scored].sort((a, b) => a.cp - b.cp)) {
    if (replies.length === MAX_ENGINE_REPLIES) break
    if (bookUcis.includes(line.uci) || line.cp - bestCp > MAX_REPLY_DROP_CP) continue
    const san = sanOf(fen, line.uci)
    if (san) replies.push({ san, uci: line.uci, evalCp: line.cp })
  }
  return { bestCp, replies }
}

function sanOf(fen: string, uci: string): string | null {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      .san
  } catch {
    return null
  }
}
