import { describe, expect, it } from 'vitest'
import { parsePgn, type PgnMove } from './pgnParser'

/** The main line's SANs, with variations in brackets, for compact assertions. */
function show(moves: PgnMove[]): string {
  return moves.map((m) => [m.san, ...m.variations.map((v) => `(${show(v)})`)].join(' ')).join(' ')
}

describe('parsePgn', () => {
  it('reads headers and the main line, skipping numbers, NAGs and the result', () => {
    const [game] = parsePgn('[Event "Test"]\n[White "A \\"B\\" C"]\n\n1. e4 $1 e5 2.Nf3 Nc6 1-0')
    expect(game.headers).toEqual({ Event: 'Test', White: 'A "B" C' })
    expect(show(game.moves)).toBe('e4 e5 Nf3 Nc6')
  })

  it('reads nested variations as alternatives to the move before them', () => {
    const [game] = parsePgn('1. e4 e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) (1... e6) 2. Nf3 *')
    expect(show(game.moves)).toBe('e4 e5 (c5 Nf3 (c3 d5) d6) (e6) Nf3')
  })

  it('keeps comments, minus clock and arrow commands, on the move before them', () => {
    const [game] = parsePgn(
      '{Intro} 1. e4 {Best by test. [%clk 0:03:00]} {Really.} e5 ; to end of line\n2. Nf3 {[%eval 0.3]} *'
    )
    expect(game.comment).toBe('Intro')
    expect(game.moves.map((m) => m.comment)).toEqual([
      'Best by test. Really.',
      'to end of line',
      undefined
    ])
  })

  it('strips move-quality marks and reads 0-0 as castling', () => {
    const [game] = parsePgn('1. e4! e5?! 2. Nf3!! Nc6? 3. Bc4 !? Nf6 4. 0-0 0-0-0+ *')
    expect(show(game.moves)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 O-O O-O-O+')
  })

  it('splits several games, also when a result is missing between them', () => {
    const games = parsePgn('[Event "1"]\n1. e4 *\n\n[Event "2"]\n1. d4\n\n[Event "3"]\n1. c4 0-1')
    expect(games.map((g) => [g.headers.Event, show(g.moves)])).toEqual([
      ['1', 'e4'],
      ['2', 'd4'],
      ['3', 'c4']
    ])
  })

  it('handles Windows line endings, a byte-order mark and %-escaped lines', () => {
    const games = parsePgn('\uFEFF[Event "x"]\r\n% a comment line\r\n1. e4 e5 *\r\n')
    expect(games).toHaveLength(1)
    expect(show(games[0].moves)).toBe('e4 e5')
  })

  it('reads past broken text with warnings', () => {
    const [unclosedComment] = parsePgn('1. e4 {oops e5 2. Nf3')
    expect(show(unclosedComment.moves)).toBe('e4')
    expect(unclosedComment.warnings).toEqual(['A comment was never closed'])

    const [unbalanced] = parsePgn('1. e4 e5 ) 2. Nf3 (2. Nc3 *')
    expect(show(unbalanced.moves)).toBe('e4 e5 Nf3 (Nc3)')
    expect(unbalanced.warnings).toEqual([
      'A ")" had no matching "("',
      'A variation was never closed'
    ])

    const [early] = parsePgn('(1. d4) 1. e4 *')
    expect(show(early.moves)).toBe('e4')
    expect(early.warnings).toEqual(['A variation came before any move, so it was skipped'])
  })

  it('finds no games in text that has none', () => {
    expect(parsePgn('')).toEqual([])
    expect(parsePgn('   \n\n')).toEqual([])
  })
})
