// A parser for one line of PGN movetext without variations, as used by the curated
// openings: `1. e4 e5 2. Nf3 {Develops with tempo.} Nc6`. Full PGN, with headers and
// nested variations, is PgnImporter's job (`src/core/pgn/`).

export interface LineMove {
  san: string
  /** The `{comment}` written after the move. */
  annotation?: string
}

export class MovetextError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MovetextError'
  }
}

const MOVE_NUMBER = /^\d+\.(\.\.)?$/
const RESULT = /^(1-0|0-1|1\/2-1\/2|\*)$/
const NAG = /^\$\d+$/

export function parseMovetext(text: string): LineMove[] {
  const moves: LineMove[] = []
  const tokens = text.match(/\{[^}]*\}?|[^\s{]+/g) ?? []

  for (const token of tokens) {
    if (token.startsWith('{')) {
      if (!token.endsWith('}')) throw new MovetextError(`Unclosed comment: ${token}`)
      const comment = token.slice(1, -1).replace(/\s+/g, ' ').trim()
      const last = moves.at(-1)
      if (!last) throw new MovetextError('A comment must follow a move')
      if (comment) last.annotation = last.annotation ? `${last.annotation} ${comment}` : comment
      continue
    }
    if (token.startsWith('(') || token.endsWith(')')) {
      throw new MovetextError('Variations are not supported here; write each line separately')
    }
    // "1." and "1..." on their own, or glued to the move ("1.e4").
    const glued = /^\d+\.(?:\.\.)?(.+)$/.exec(token)
    const san = glued ? glued[1] : token
    if (MOVE_NUMBER.test(token) || RESULT.test(san) || NAG.test(san)) continue
    // Drop move-quality marks (!, ?, !?), which aren't part of the SAN.
    moves.push({ san: san.replace(/[!?]+$/, '') })
  }
  return moves
}
