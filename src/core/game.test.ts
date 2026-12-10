import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { gameStatus, isPromotionMove, legalDests, toMoveRows, turnColor } from './game'

describe('legalDests', () => {
  it('lists every legal destination from the start position', () => {
    const dests = legalDests(new Chess())
    expect(dests.get('e2')).toEqual(['e3', 'e4'])
    expect(dests.get('g1')?.sort()).toEqual(['f3', 'h3'])
    expect(dests.has('e1')).toBe(false) // king has no moves
    const total = [...dests.values()].reduce((n, d) => n + d.length, 0)
    expect(total).toBe(20)
  })

  it('only lists moves for the side to move', () => {
    const chess = new Chess()
    chess.move('e4')
    const dests = legalDests(chess)
    expect(dests.has('e4')).toBe(false)
    expect(dests.get('e7')).toEqual(['e6', 'e5'])
  })

  it('lists a promotion square once, not once per piece', () => {
    const chess = new Chess('8/P7/8/8/8/8/8/k6K w - - 0 1')
    expect(legalDests(chess).get('a7')).toEqual(['a8'])
  })
})

describe('turnColor', () => {
  it('maps chess.js colors to board colors', () => {
    const chess = new Chess()
    expect(turnColor(chess)).toBe('white')
    chess.move('d4')
    expect(turnColor(chess)).toBe('black')
  })
})

describe('isPromotionMove', () => {
  it('is true for a pawn reaching the last rank', () => {
    const chess = new Chess('8/P7/8/8/8/8/8/k6K w - - 0 1')
    expect(isPromotionMove(chess, 'a7', 'a8')).toBe(true)
  })

  it('is false for ordinary moves', () => {
    const chess = new Chess()
    expect(isPromotionMove(chess, 'e2', 'e4')).toBe(false)
    expect(isPromotionMove(chess, 'g1', 'f3')).toBe(false)
  })
})

describe('gameStatus', () => {
  it('reports whose turn it is', () => {
    expect(gameStatus(new Chess())).toEqual({ kind: 'playing', turn: 'white' })
  })

  it('reports check', () => {
    const chess = new Chess()
    for (const san of ['e4', 'f5', 'Qh5+']) chess.move(san)
    expect(gameStatus(chess)).toEqual({ kind: 'check', turn: 'black' })
  })

  it('reports checkmate with the winner', () => {
    const chess = new Chess()
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) chess.move(san)
    expect(gameStatus(chess)).toEqual({ kind: 'checkmate', winner: 'black' })
  })

  it('reports stalemate', () => {
    const chess = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(gameStatus(chess)).toEqual({ kind: 'draw', reason: 'stalemate' })
  })

  it('reports insufficient material', () => {
    const chess = new Chess('8/8/8/8/8/8/8/k6K w - - 0 1')
    expect(gameStatus(chess)).toEqual({ kind: 'draw', reason: 'insufficient material' })
  })

  it('reports threefold repetition', () => {
    const chess = new Chess()
    for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) chess.move(san)
    expect(gameStatus(chess)).toEqual({ kind: 'draw', reason: 'threefold repetition' })
  })

  it('reports the fifty-move rule', () => {
    const chess = new Chess('8/8/8/8/8/8/R7/k6K w - - 100 80')
    expect(gameStatus(chess)).toEqual({ kind: 'draw', reason: 'fifty-move rule' })
  })
})

describe('toMoveRows', () => {
  it('pairs moves into numbered rows with their ply index', () => {
    expect(toMoveRows(['e4', 'e5', 'Nf3'])).toEqual([
      { number: 1, white: { san: 'e4', ply: 0 }, black: { san: 'e5', ply: 1 } },
      { number: 2, white: { san: 'Nf3', ply: 2 } }
    ])
  })

  it('returns no rows for an empty game', () => {
    expect(toMoveRows([])).toEqual([])
  })
})
