import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { Score } from '../engine/uci'
import {
  classifyLoss,
  type Classification,
  type ReviewedMove,
  reviewGame,
  reviewSummary,
  type ReviewAnalyzer,
  type ReviewMoveInput
} from './reviewClassifier'

describe('classifyLoss', () => {
  it.each([
    [0, null],
    [49, null],
    [50, 'inaccuracy'],
    [99, 'inaccuracy'],
    [100, 'mistake'],
    [199, 'mistake'],
    [200, 'blunder'],
    [5000, 'blunder']
  ])('%i cp is %s', (loss, kind) => {
    expect(classifyLoss(loss)).toBe(kind)
  })
})

/** Plays SANs from the start, as a spar's moves, alternating user and bot. */
function game(
  sans: string[],
  userColor: 'white' | 'black' = 'white'
): { startFen: string; moves: ReviewMoveInput[] } {
  const chess = new Chess()
  const startFen = chess.fen()
  const moves = sans.map((san) => {
    const m = chess.move(san)
    const by: 'user' | 'bot' = (m.color === 'w') === (userColor === 'white') ? 'user' : 'bot'
    return { san: m.san, uci: m.from + m.to + (m.promotion ?? ''), fen: chess.fen(), by }
  })
  return { startFen, moves }
}

/** An engine that answers from a table of positions (scores from White's side). */
function scripted(table: Record<string, { score?: Score; bestmove: string | null }>): {
  analyzer: ReviewAnalyzer
  searched: string[]
} {
  const searched: string[] = []
  return {
    searched,
    analyzer: {
      analyze: async (fen) => {
        searched.push(fen)
        const answer = table[fen]
        if (!answer) throw new Error(`Unexpected position ${fen}`)
        return answer
      }
    }
  }
}

const cp = (value: number): Score => ({ kind: 'cp', value })

describe('reviewGame', () => {
  it('measures each user move against the best move and classifies the loss', async () => {
    const g = game(['e4', 'e5', 'Qh5', 'Nc6', 'Qxf7+'])
    const [p0, p1, p2, p3, p4, p5] = [g.startFen, ...g.moves.map((m) => m.fen)]
    const { analyzer, searched } = scripted({
      [p0]: { score: cp(30), bestmove: 'e2e4' },
      [p1]: { score: cp(30), bestmove: 'e7e5' },
      [p2]: { score: cp(30), bestmove: 'g1f3' },
      [p3]: { score: cp(-40), bestmove: 'b8c6' },
      [p4]: { score: cp(20), bestmove: 'f1c4' },
      [p5]: { score: cp(-600), bestmove: 'e8f7' }
    })
    const progress: number[] = []
    const review = await reviewGame({ ...g, firstPly: 0, userColor: 'white' }, analyzer, {
      movetime: 1,
      onProgress: (done) => progress.push(done)
    })

    expect(review.map((m) => [m.san, m.lossCp, m.kind, m.bestSan])).toEqual([
      ['e4', 0, null, undefined], // the engine's own move
      ['Qh5', 70, 'inaccuracy', 'Nf3'],
      ['Qxf7+', 620, 'blunder', 'Bc4']
    ])
    expect(review[1]).toMatchObject({ ply: 2, fenBefore: p2, before: 30, after: -40 })
    // Every position around a user move once, here all six.
    expect(searched).toEqual([p0, p1, p2, p3, p4, p5])
    expect(progress).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('reads evals from Black’s side when the user is Black, and caps them', async () => {
    const g = game(['e4', 'f6', 'd4', 'g5'], 'black')
    const [p0, p1, p2, p3, p4] = [g.startFen, ...g.moves.map((m) => m.fen)]
    const { analyzer, searched } = scripted({
      [p1]: { score: cp(40), bestmove: 'e7e5' },
      [p2]: { score: cp(90), bestmove: 'd2d4' },
      [p3]: { score: { kind: 'mate', value: 1 }, bestmove: 'd1h5' },
      [p4]: { score: { kind: 'mate', value: 1 }, bestmove: 'd1h5' }
    })
    const review = await reviewGame({ ...g, firstPly: 0, userColor: 'black' }, analyzer, {
      movetime: 1
    })
    expect(searched).not.toContain(p0)
    expect(review.map((m) => [m.san, m.before, m.after, m.kind])).toEqual([
      ['f6', -40, -90, 'inaccuracy'],
      // A mate counts as the ten-pawn cap.
      ['g5', -1000, -1000, null]
    ])
  })

  it('scores a mating move without asking the engine about the mate', async () => {
    const g = game(['f3', 'e5', 'g4', 'Qh4#'], 'black')
    const [, p1, p2, p3, p4] = [g.startFen, ...g.moves.map((m) => m.fen)]
    const { analyzer, searched } = scripted({
      [p1]: { score: cp(-60), bestmove: 'e7e5' },
      [p2]: { score: cp(-80), bestmove: 'e7e5' },
      [p3]: { score: { kind: 'mate', value: -1 }, bestmove: 'd8h4' }
    })
    const review = await reviewGame({ ...g, firstPly: 0, userColor: 'black' }, analyzer, {
      movetime: 1
    })
    expect(searched).not.toContain(p4)
    expect(review.at(-1)).toMatchObject({ san: 'Qh4#', lossCp: 0, kind: null })
  })

  it('fails rather than guess when the engine fails or gives no score', async () => {
    const g = game(['e4'])
    await expect(
      reviewGame({ ...g, firstPly: 0, userColor: 'white' }, scripted({}).analyzer, {
        movetime: 1
      })
    ).rejects.toThrow()
    const noScore = scripted({ [g.startFen]: { bestmove: 'e2e4' } }).analyzer
    await expect(
      reviewGame({ ...g, firstPly: 0, userColor: 'white' }, noScore, { movetime: 1 })
    ).rejects.toThrow(/No score/)
  })

  it('stops when cancelled', async () => {
    const g = game(['e4'])
    const controller = new AbortController()
    controller.abort()
    await expect(
      reviewGame({ ...g, firstPly: 0, userColor: 'white' }, scripted({}).analyzer, {
        movetime: 1,
        signal: controller.signal
      })
    ).rejects.toThrow(/cancelled/)
  })
})

describe('reviewSummary', () => {
  it('counts flagged moves, worst first', () => {
    const m = (kind: Classification | null): ReviewedMove => ({ kind }) as ReviewedMove
    expect(reviewSummary([m('inaccuracy'), m('blunder'), m(null), m('inaccuracy')])).toBe(
      '1 blunder, 2 inaccuracies'
    )
    expect(reviewSummary([m(null)])).toBeNull()
  })
})
