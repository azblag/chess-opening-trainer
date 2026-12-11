import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import type { SearchInfo } from '../engine/uci'
import { engineReplies, MAX_REPLY_DROP_CP } from './replies'
import { coachVerdict, formatPawns } from './verdict'

// After 1. e4: Black to move, the user is White.
const fen = (() => {
  const c = new Chess()
  c.move('e4')
  return c.fen()
})()
const line = (uci: string, cp: number, multipv?: number): SearchInfo => ({
  depth: 10,
  score: { kind: 'cp', value: cp },
  pv: [uci],
  ...(multipv ? { multipv } : {})
})

describe('engineReplies', () => {
  it('offers the best replies outside the book, best first, from the user’s side', () => {
    const result = engineReplies(
      fen,
      [line('c7c5', 30), line('e7e5', 25, 2), line('e7e6', 35, 3), line('c7c6', 40, 4)],
      ['e7e5'],
      'white'
    )
    expect(result?.bestCp).toBe(25)
    expect(result?.replies).toEqual([
      { san: 'c5', uci: 'c7c5', evalCp: 30 },
      { san: 'e6', uci: 'e7e6', evalCp: 35 },
      { san: 'c6', uci: 'c7c6', evalCp: 40 }
    ])
  })

  it('leaves out replies that lose outright, and keeps at most three', () => {
    const result = engineReplies(
      fen,
      [
        line('e7e5', 20),
        line('c7c5', 30, 2),
        line('e7e6', 40, 3),
        line('c7c6', 50, 4),
        line('g7g5', 20 + MAX_REPLY_DROP_CP + 1, 5)
      ],
      [],
      'white'
    )
    expect(result?.replies.map((r) => r.san)).toEqual(['e5', 'c5', 'e6'])
    expect(engineReplies(fen, [line('e7e5', 20), line('g7g5', 400, 2)], ['e7e5'], 'white')).toEqual(
      { bestCp: 20, replies: [] }
    )
  })

  it('reads evals from Black’s side for a Black repertoire', () => {
    // The user is Black, so White's +30 is −30 for the user.
    const start = new Chess().fen()
    const result = engineReplies(start, [line('e2e4', 30), line('d2d4', 10, 2)], [], 'black')
    expect(result?.bestCp).toBe(-30)
    expect(result?.replies.map((r) => [r.san, r.evalCp])).toEqual([
      ['e4', -30],
      ['d4', -10]
    ])
  })

  it('has nothing without lines', () => {
    expect(engineReplies(fen, [], [], 'white')).toBeNull()
  })
})

describe('coachVerdict', () => {
  it('keeps the edge when the final eval holds up', () => {
    expect(coachVerdict(180, 160)).toEqual({ kind: 'kept', finalCp: 160 })
    expect(coachVerdict(180, 400).kind).toBe('kept')
  })

  it('lets it slip when the final eval drops', () => {
    expect(coachVerdict(180, 20)).toEqual({ kind: 'slipped', finalCp: 20 })
  })

  it('formats pawns with a sign', () => {
    expect(formatPawns(180)).toBe('+1.80')
    expect(formatPawns(-20)).toBe('−0.20')
    expect(formatPawns(0)).toBe('0.00')
  })
})
