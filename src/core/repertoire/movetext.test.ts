import { describe, expect, it } from 'vitest'
import { MovetextError, parseMovetext } from './movetext'

describe('parseMovetext', () => {
  it('reads moves and skips move numbers', () => {
    expect(parseMovetext('1. e4 e5 2. Nf3 Nc6 3.Bb5').map((m) => m.san)).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
      'Bb5'
    ])
  })

  it('attaches comments to the move before them, across line breaks', () => {
    expect(parseMovetext('1. e4 {Best by test.} e5 {A classical\n   reply.}')).toEqual([
      { san: 'e4', annotation: 'Best by test.' },
      { san: 'e5', annotation: 'A classical reply.' }
    ])
  })

  it('handles Black move numbers, results, NAGs and quality marks', () => {
    expect(parseMovetext('5... d6 6. O-O!? $1 O-O?! 1-0').map((m) => m.san)).toEqual([
      'd6',
      'O-O',
      'O-O'
    ])
  })

  it('joins two comments on one move', () => {
    expect(parseMovetext('1. d4 {First.} {Second.}')).toEqual([
      { san: 'd4', annotation: 'First. Second.' }
    ])
  })

  it('rejects variations, unclosed comments and a leading comment', () => {
    expect(() => parseMovetext('1. e4 (1. d4 d5) e5')).toThrow(MovetextError)
    expect(() => parseMovetext('1. e4 {oops')).toThrow(/Unclosed/)
    expect(() => parseMovetext('{Intro} 1. e4')).toThrow(/follow a move/)
  })

  it('returns nothing for empty text', () => {
    expect(parseMovetext('  ')).toEqual([])
  })
})
