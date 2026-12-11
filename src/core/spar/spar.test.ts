import { describe, expect, it } from 'vitest'
import {
  canUndoSpar,
  endSpar,
  undoSpar,
  sparPgn,
  sparResult,
  playOn,
  playSparBotMove,
  playSparUserMove,
  sparFen,
  sparGame,
  startSpar
} from './spar'

const ITALIAN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3']

describe('startSpar', () => {
  it('starts where the book ended, with the side to move', () => {
    // The line ends on White's c3, so Black (the bot, if the user is White) moves first.
    const asWhite = startSpar(ITALIAN, 'white', 3)
    expect(asWhite).toMatchObject({ phase: 'bot', movesLeft: 3, moves: [], end: null })
    expect(sparFen(asWhite)).toBe(sparGame(asWhite).fen())

    const asBlack = startSpar(ITALIAN, 'black', 3)
    expect(asBlack.phase).toBe('user')
  })

  it('asks for at least one move', () => {
    expect(startSpar(ITALIAN, 'black', 0).movesLeft).toBe(1)
  })
})

describe('playing a spar', () => {
  it('alternates bot and user and stops after the user’s last move', () => {
    let s = startSpar(ITALIAN, 'white', 2)
    s = playSparBotMove(s, 'g8f6')
    expect(s).toMatchObject({ phase: 'user', movesLeft: 2 })
    s = playSparUserMove(s, { from: 'd2', to: 'd4' })
    expect(s).toMatchObject({ phase: 'bot', movesLeft: 1 })
    s = playSparBotMove(s, 'e5d4')
    s = playSparUserMove(s, { from: 'c3', to: 'd4' })
    expect(s).toMatchObject({ phase: 'over', movesLeft: 0, end: { kind: 'limit' } })
    expect(s.moves.map((m) => `${m.by}:${m.san}`)).toEqual([
      'bot:Nf6',
      'user:d4',
      'bot:exd4',
      'user:cxd4'
    ])
  })

  it('ignores illegal and out-of-turn moves', () => {
    const s = startSpar(ITALIAN, 'white', 2)
    expect(playSparUserMove(s, { from: 'd2', to: 'd4' })).toBe(s) // bot's turn
    const userTurn = playSparBotMove(s, 'g8f6')
    expect(playSparUserMove(userTurn, { from: 'd2', to: 'd5' })).toBe(userTurn)
  })

  it('refuses an illegal engine move', () => {
    expect(() => playSparBotMove(startSpar(ITALIAN, 'white', 2), 'e1e3')).toThrow(/illegal/)
  })

  it('ends early on checkmate', () => {
    // 1. f3 e5 2. g4 ... and the bot mates with Qh4#.
    let s = startSpar(['f3', 'e5', 'g4'], 'white', 5)
    s = playSparBotMove(s, 'd8h4')
    expect(s).toMatchObject({ phase: 'over', end: { kind: 'checkmate', winner: 'black' } })
  })

  it('counts the book moves toward threefold repetition', () => {
    let s = startSpar(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6'], 'white', 5)
    s = playSparUserMove(s, { from: 'f3', to: 'g1' })
    s = playSparBotMove(s, 'f6g8')
    expect(s.end).toEqual({ kind: 'draw', reason: 'threefold repetition' })
  })

  it('ends when the user stops or the engine fails, once', () => {
    const s = startSpar(ITALIAN, 'white', 4)
    const ended = endSpar(s, 'ended')
    expect(ended).toMatchObject({ phase: 'over', end: { kind: 'ended' } })
    expect(endSpar(ended, 'engine')).toBe(ended)
    expect(endSpar(s, 'engine').end).toEqual({ kind: 'engine' })
  })
})

describe('playOn', () => {
  it('lifts the limit once it is reached, so the game goes on', () => {
    let s = startSpar(ITALIAN, 'black', 1)
    s = playSparUserMove(s, { from: 'g8', to: 'f6' })
    expect(s.end).toEqual({ kind: 'limit' })

    s = playOn(s)
    expect(s).toMatchObject({ phase: 'bot', end: null, movesLeft: Infinity })
    s = playSparBotMove(s, 'd2d4')
    s = playSparUserMove(s, { from: 'e5', to: 'd4' })
    expect(s).toMatchObject({ phase: 'bot', movesLeft: Infinity })
  })

  it('does nothing unless the spar ended on its limit', () => {
    const running = startSpar(ITALIAN, 'black', 3)
    expect(playOn(running)).toBe(running)
    const ended = endSpar(running, 'ended')
    expect(playOn(ended)).toBe(ended)
  })
})

describe('sparPgn', () => {
  it('writes the book and spar moves with the players and result', () => {
    let s = startSpar(['f3', 'e5', 'g4'], 'white', 5)
    s = playSparBotMove(s, 'd8h4')
    const pgn = sparPgn(s, 1500, new Date('2026-12-10T12:00:00Z'))
    expect(pgn).toContain('[Event "Spar"]')
    expect(pgn).toContain('[Date "2026.12.10"]')
    expect(pgn).toContain('[White "You"]')
    expect(pgn).toContain('[Black "Stockfish (1500)"]')
    expect(pgn).toContain('[Result "0-1"]')
    expect(pgn).toMatch(/1\. f3 e5 2\. g4 Qh4# 0-1$/)
  })

  it('leaves a stopped spar unfinished', () => {
    expect(sparResult(endSpar(startSpar(ITALIAN, 'white', 2), 'ended'))).toBe('*')
  })
})

describe('undoSpar', () => {
  const book = ['e4', 'e5', 'Nf3', 'Nc6']

  it('has nothing to take back before the user’s first move', () => {
    const state = startSpar(book, 'white', 3)
    expect(canUndoSpar(state)).toBe(false)
    expect(undoSpar(state)).toBe(state)
  })

  it('takes back the user’s move and the bot’s reply, and gives the move back', () => {
    let state = startSpar(book, 'white', 3)
    state = playSparUserMove(state, { from: 'f1', to: 'c4' })
    state = playSparBotMove(state, 'g8f6')
    expect(state.movesLeft).toBe(2)
    const undone = undoSpar(state)
    expect(undone.moves).toEqual([])
    expect(undone).toMatchObject({ phase: 'user', movesLeft: 3, end: null })
    expect(sparFen(undone)).toBe(state.startFen)
  })

  it('takes back a move the bot is still answering', () => {
    let state = startSpar(book, 'white', 3)
    state = playSparUserMove(state, { from: 'f1', to: 'c4' })
    expect(state.phase).toBe('bot')
    expect(undoSpar(state)).toMatchObject({ phase: 'user', moves: [] })
  })

  it('reopens a spar that hit its move limit', () => {
    let state = startSpar(book, 'white', 1)
    state = playSparUserMove(state, { from: 'f1', to: 'c4' })
    expect(state.end).toEqual({ kind: 'limit' })
    expect(undoSpar(state)).toMatchObject({ phase: 'user', movesLeft: 1, end: null })
  })

  it('keeps an unlimited game unlimited', () => {
    let state = playOn(playSparUserMove(startSpar(book, 'white', 1), { from: 'f1', to: 'c4' }))
    state = playSparBotMove(state, 'g8f6')
    state = playSparUserMove(state, { from: 'd2', to: 'd3' })
    expect(undoSpar(state).movesLeft).toBe(Infinity)
  })

  it('takes back a mating move', () => {
    let state = startSpar(['f3', 'e5', 'g4'], 'black', 3)
    state = playSparUserMove(state, { from: 'd8', to: 'h4' })
    expect(state.end).toEqual({ kind: 'checkmate', winner: 'black' })
    expect(undoSpar(state)).toMatchObject({ phase: 'user', end: null, moves: [] })
  })
})
