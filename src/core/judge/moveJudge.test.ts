import { describe, expect, it, vi } from 'vitest'
import { EngineDownError } from '../engine/EngineService'
import type { Score } from '../engine/uci'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import { judgeMove, scoreToCp, type Analyzer } from './moveJudge'

// White to move at the start; book move 1. e4.
const white = new RepertoireTree('white')
white.addLine(['e4', 'e5'])
// Black to move after 1. e4; book moves 1... c5 and 1... e5.
const black = new RepertoireTree('black')
black.addLine(['e4', 'c5'])
black.addLine(['e4', 'e5'])

interface Reply {
  score?: Score
  pv?: string[]
}

/** A fake engine: answers by which moves the search was limited to. */
function fakeAnalyzer(byMoves: Record<string, Reply>): Analyzer & { calls: string[][] } {
  const calls: string[][] = []
  return {
    calls,
    analyze: vi.fn(async (_fen: string, { searchMoves }: { searchMoves: string[] }) => {
      calls.push(searchMoves)
      const reply = byMoves[searchMoves.join(' ')]
      if (!reply) throw new Error(`unexpected search ${searchMoves.join(' ')}`)
      return { bestmove: reply.pv?.[0] ?? null, score: reply.score, pv: reply.pv ?? [] }
    })
  }
}

const cp = (value: number): Score => ({ kind: 'cp', value })

describe('judgeMove', () => {
  it('calls a move within the threshold playable, not a mistake', async () => {
    const engine = fakeAnalyzer({
      d2d4: { score: cp(28), pv: ['d2d4', 'd7d5'] },
      e2e4: { score: cp(35), pv: ['e2e4', 'e7e5'] }
    })
    const result = await judgeMove(white.root, 'd4', engine)
    expect(result).toEqual({ kind: 'playable', san: 'd4', bookSans: ['e4'], lossCp: 7 })
    expect(engine.calls).toEqual([['d2d4'], ['e2e4']])
  })

  it('calls a clearly worse move a mistake, with the drop and the refutation', async () => {
    const engine = fakeAnalyzer({
      g2g4: { score: cp(-70), pv: ['g2g4', 'd7d5', 'h2h3'] },
      e2e4: { score: cp(35), pv: ['e2e4'] }
    })
    expect(await judgeMove(white.root, 'g4', engine)).toEqual({
      kind: 'mistake',
      san: 'g4',
      bookSans: ['e4'],
      lossCp: 105,
      refutation: 'd5'
    })
  })

  it("judges from Black's side when Black is to move", async () => {
    const afterE4 = black.nodeAt(['e4'])!
    // White's view: +40 after 1... d6 is worse for Black than +30 after the book moves.
    const engine = fakeAnalyzer({
      d7d6: { score: cp(40), pv: ['d7d6'] },
      'c7c5 e7e5': { score: cp(30), pv: ['c7c5'] }
    })
    expect(await judgeMove(afterE4, 'd6', engine)).toMatchObject({
      kind: 'playable',
      bookSans: ['c5', 'e5'],
      lossCp: 10
    })

    const blunder = fakeAnalyzer({
      f7f6: { score: cp(150), pv: ['f7f6', 'd2d4'] },
      'c7c5 e7e5': { score: cp(30), pv: ['c7c5'] }
    })
    expect(await judgeMove(afterE4, 'f6', blunder)).toMatchObject({
      kind: 'mistake',
      lossCp: 120,
      refutation: 'd4'
    })
  })

  it('uses the threshold it is given', async () => {
    const engine = fakeAnalyzer({
      d2d4: { score: cp(0), pv: ['d2d4'] },
      e2e4: { score: cp(35), pv: ['e2e4'] }
    })
    expect((await judgeMove(white.root, 'd4', engine)).kind).toBe('mistake')
    expect(
      (await judgeMove(white.root, 'd4', engine, { thresholdCp: 50, movetime: 100 })).kind
    ).toBe('playable')
  })

  it('treats a move that only allows mate as a mistake', async () => {
    const engine = fakeAnalyzer({
      f2f3: { score: { kind: 'mate', value: -1 }, pv: ['f2f3'] },
      e2e4: { score: cp(35), pv: ['e2e4'] }
    })
    expect((await judgeMove(white.root, 'f3', engine)).kind).toBe('mistake')
  })

  it('falls back to a plain wrong move when the engine is down', async () => {
    const engine: Analyzer = {
      analyze: () => Promise.reject(new EngineDownError())
    }
    expect(await judgeMove(white.root, 'd4', engine)).toEqual({
      kind: 'unjudged',
      san: 'd4',
      bookSans: ['e4']
    })
  })

  it('falls back when a search ends without a score', async () => {
    const engine = fakeAnalyzer({ d2d4: { pv: ['d2d4'] }, e2e4: { score: cp(35) } })
    expect((await judgeMove(white.root, 'd4', engine)).kind).toBe('unjudged')
  })
})

describe('scoreToCp', () => {
  it('ranks mates beyond any centipawn score, quicker mates further', () => {
    expect(scoreToCp({ kind: 'cp', value: 120 })).toBe(120)
    expect(scoreToCp({ kind: 'mate', value: 1 })).toBeGreaterThan(
      scoreToCp({ kind: 'mate', value: 5 })
    )
    expect(scoreToCp({ kind: 'mate', value: 5 })).toBeGreaterThan(10_000)
    expect(scoreToCp({ kind: 'mate', value: -1 })).toBeLessThan(
      scoreToCp({ kind: 'mate', value: -5 })
    )
  })
})
