import { describe, expect, it } from 'vitest'
import { evalDisplay } from './evalDisplay'

const FEN_A = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const FEN_B = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
const playing = { kind: 'playing', turn: 'white' } as const

describe('evalDisplay', () => {
  it('shows nothing before the first eval', () => {
    expect(evalDisplay(playing, FEN_A, null)).toBeNull()
  })

  it('formats a live eval for the bar and the panel', () => {
    expect(
      evalDisplay(playing, FEN_A, { fen: FEN_A, score: { kind: 'cp', value: -45 }, depth: 14 })
    ).toMatchObject({ barLabel: '0.5', text: '−0.45', depth: 14, stale: false })
  })

  it('marks an eval from the previous position as stale', () => {
    expect(
      evalDisplay(playing, FEN_B, { fen: FEN_A, score: { kind: 'cp', value: 20 }, depth: 20 })
    ).toMatchObject({ stale: true })
  })

  it('shows the result once the game is over, ignoring the engine', () => {
    const sample = { fen: FEN_A, score: { kind: 'cp', value: 0 } as const, depth: 1 }
    expect(evalDisplay({ kind: 'checkmate', winner: 'black' }, FEN_A, sample)).toMatchObject({
      share: 0,
      text: '0-1'
    })
    expect(evalDisplay({ kind: 'draw', reason: 'stalemate' }, FEN_A, null)).toMatchObject({
      share: 0.5,
      text: '½-½'
    })
  })
})
