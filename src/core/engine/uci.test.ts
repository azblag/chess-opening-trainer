import { describe, expect, it } from 'vitest'
import { compactScore, formatScore, parseBestmove, parseInfo, sideToMove, whiteShare } from './uci'

describe('parseInfo', () => {
  it('reads depth, score and pv', () => {
    expect(
      parseInfo(
        'info depth 18 seldepth 24 multipv 1 score cp 34 nodes 512 nps 1000 hashfull 3 time 500 pv e2e4 e7e5 g1f3',
        'w'
      )
    ).toEqual({ depth: 18, score: { kind: 'cp', value: 34 }, pv: ['e2e4', 'e7e5', 'g1f3'] })
  })

  it("flips the score to White's view when Black is to move", () => {
    expect(parseInfo('info depth 5 score cp 40 pv e7e5', 'b')?.score).toEqual({
      kind: 'cp',
      value: -40
    })
    expect(parseInfo('info depth 5 score mate 2 pv d8h4', 'b')?.score).toEqual({
      kind: 'mate',
      value: -2
    })
  })

  it('numbers the lines of a multi-line search after the first', () => {
    expect(parseInfo('info depth 9 multipv 3 score cp -12 pv b8c6', 'w')).toEqual({
      depth: 9,
      score: { kind: 'cp', value: -12 },
      pv: ['b8c6'],
      multipv: 3
    })
  })

  it('skips lines without an exact score', () => {
    expect(parseInfo('info string NNUE evaluation using nn-1.nnue', 'w')).toBeNull()
    expect(parseInfo('info depth 10 currmove e2e4 currmovenumber 1', 'w')).toBeNull()
    expect(parseInfo('info depth 12 score cp 50 lowerbound nodes 1 pv e2e4', 'w')).toBeNull()
    expect(parseInfo('bestmove e2e4', 'w')).toBeNull()
  })
})

describe('parseBestmove', () => {
  it('reads the move and the ponder move', () => {
    expect(parseBestmove('bestmove e2e4 ponder e7e5')).toEqual({
      bestmove: 'e2e4',
      ponder: 'e7e5'
    })
    expect(parseBestmove('bestmove e7e8q')).toEqual({ bestmove: 'e7e8q' })
  })

  it('maps (none) to null', () => {
    expect(parseBestmove('bestmove (none)')).toEqual({ bestmove: null })
  })

  it('ignores other lines', () => {
    expect(parseBestmove('info depth 1 score cp 0')).toBeNull()
  })
})

describe('sideToMove', () => {
  it('reads the FEN turn field', () => {
    expect(sideToMove('8/8/8/8/8/8/8/K6k b - - 0 1')).toBe('b')
    expect(sideToMove('8/8/8/8/8/8/8/K6k w - - 0 1')).toBe('w')
  })
})

describe('formatScore', () => {
  it('shows pawns with a sign, and mates with #', () => {
    expect(formatScore({ kind: 'cp', value: 34 })).toBe('+0.34')
    expect(formatScore({ kind: 'cp', value: -120 })).toBe('−1.20')
    expect(formatScore({ kind: 'cp', value: 0 })).toBe('0.00')
    expect(formatScore({ kind: 'mate', value: 3 })).toBe('#3')
    expect(formatScore({ kind: 'mate', value: -2 })).toBe('#−2')
  })
})

describe('compactScore', () => {
  it('drops the sign and shortens big scores', () => {
    expect(compactScore({ kind: 'cp', value: 34 })).toBe('0.3')
    expect(compactScore({ kind: 'cp', value: -250 })).toBe('2.5')
    expect(compactScore({ kind: 'cp', value: 1234 })).toBe('12')
    expect(compactScore({ kind: 'mate', value: -3 })).toBe('#3')
  })
})

describe('whiteShare', () => {
  it('is even at 0 and symmetric', () => {
    expect(whiteShare({ kind: 'cp', value: 0 })).toBe(0.5)
    const plus = whiteShare({ kind: 'cp', value: 200 })
    const minus = whiteShare({ kind: 'cp', value: -200 })
    expect(plus).toBeGreaterThan(0.6)
    expect(plus + minus).toBeCloseTo(1)
  })

  it('fills the bar for a mate and flattens out for huge scores', () => {
    expect(whiteShare({ kind: 'mate', value: 4 })).toBe(1)
    expect(whiteShare({ kind: 'mate', value: -1 })).toBe(0)
    expect(whiteShare({ kind: 'cp', value: 5000 })).toBe(whiteShare({ kind: 'cp', value: 1000 }))
    expect(whiteShare({ kind: 'cp', value: 1000 })).toBeLessThan(1)
  })
})
