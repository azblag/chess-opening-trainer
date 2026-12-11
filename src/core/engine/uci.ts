// Parsing of the Stockfish UCI lines we care about.

/** An engine score from White's point of view. */
export type Score = { kind: 'cp'; value: number } | { kind: 'mate'; value: number }

export interface SearchInfo {
  depth: number
  score: Score
  /** Principal variation as UCI moves (e2e4, e7e8q). */
  pv: string[]
  /** Which line of a multi-line search this is (2, 3, …); missing for the first. */
  multipv?: number
}

export type Side = 'w' | 'b'

/** Whose turn it is in a FEN. */
export function sideToMove(fen: string): Side {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

/**
 * Parses an `info` line that carries a score. Returns null for lines without one
 * (`info string ...`, currmove updates) and for bound scores, which are not exact.
 * UCI scores are from the side to move; the result is turned to White's view.
 */
export function parseInfo(line: string, side: Side): SearchInfo | null {
  if (!line.startsWith('info ')) return null
  const tokens = line.split(' ')
  let depth: number | undefined
  let score: Score | undefined
  let pv: string[] = []
  let multipv = 1

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]
    if (token === 'string') return null
    if (token === 'depth') depth = Number(tokens[++i])
    else if (token === 'multipv') multipv = Number(tokens[++i])
    else if (token === 'score') {
      const kind = tokens[++i]
      const value = Number(tokens[++i])
      const next = tokens[i + 1]
      if (next === 'lowerbound' || next === 'upperbound') return null
      if ((kind === 'cp' || kind === 'mate') && Number.isFinite(value)) {
        const signed = side === 'w' ? value : -value
        score = { kind, value: signed === 0 ? 0 : signed }
      }
    } else if (token === 'pv') {
      pv = tokens.slice(i + 1).filter(Boolean)
      break
    }
  }

  if (depth === undefined || !Number.isFinite(depth) || !score) return null
  return { depth, score, pv, ...(multipv > 1 ? { multipv } : {}) }
}

/** Parses `bestmove e2e4 ponder e7e5`. `(none)` (no legal moves) becomes null. */
export function parseBestmove(line: string): { bestmove: string | null; ponder?: string } | null {
  if (!line.startsWith('bestmove')) return null
  const tokens = line.split(' ')
  const move = tokens[1]
  const ponderAt = tokens.indexOf('ponder')
  return {
    bestmove: !move || move === '(none)' ? null : move,
    ...(ponderAt > 0 && tokens[ponderAt + 1] ? { ponder: tokens[ponderAt + 1] } : {})
  }
}

/** Formats a score for display: +0.34, −1.20, #3, #−2. */
export function formatScore(score: Score): string {
  if (score.kind === 'mate') return score.value < 0 ? `#−${-score.value}` : `#${score.value}`
  const pawns = score.value / 100
  if (pawns === 0) return '0.00'
  return pawns > 0 ? `+${pawns.toFixed(2)}` : `−${(-pawns).toFixed(2)}`
}

/**
 * White's share of the eval bar, 0 to 1. Uses a logistic curve so small edges stay
 * near the middle and big ones flatten out, rather than a linear clamp.
 */
export function whiteShare(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 1 : score.value < 0 ? 0 : 0.5
  const cp = Math.max(-1000, Math.min(1000, score.value))
  return 1 / (1 + Math.exp(-0.00368208 * cp))
}

/** A short unsigned score for the eval bar, where the side is shown by position: 0.3, 12, #4. */
export function compactScore(score: Score): string {
  if (score.kind === 'mate') return `#${Math.abs(score.value)}`
  const pawns = Math.abs(score.value) / 100
  return pawns >= 10 ? String(Math.round(pawns)) : pawns.toFixed(1)
}
