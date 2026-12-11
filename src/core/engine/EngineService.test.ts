import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AbortedError,
  EngineCrashError,
  EngineDownError,
  EngineService,
  EngineTimeoutError,
  type EngineState
} from './EngineService'
import { fakeEngineFactory, type FakeEngineBehaviour } from './fakeEngine'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

/** Lets queued microtasks (the fake engine's replies) run. */
const flush = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(0)
}

async function setup(behaviours: FakeEngineBehaviour[] = []): Promise<{
  service: EngineService
  factory: ReturnType<typeof fakeEngineFactory>
  states: EngineState[]
}> {
  const factory = fakeEngineFactory(behaviours)
  const service = new EngineService(factory.create, {
    startupTimeoutMs: 1000,
    searchGraceMs: 500,
    stopTimeoutMs: 200,
    maxRestarts: 2,
    restartDelayMs: 100
  })
  const states: EngineState[] = []
  service.subscribe((s) => states.push(s))
  await flush()
  return { service, factory, states }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('EngineService startup', () => {
  it('becomes ready after the uci/isready handshake', async () => {
    const { service, factory, states } = await setup()
    expect(service.state).toBe('ready')
    expect(factory.latest().sent).toEqual(['uci', 'isready'])
    expect(states).toEqual(['ready'])
  })

  it('restarts an engine that never answers, then reports down', async () => {
    const { service, factory, states } = await setup([
      { boots: false },
      { boots: false },
      { boots: false }
    ])
    expect(service.state).toBe('starting')

    await vi.advanceTimersByTimeAsync(1000) // first start times out
    await vi.advanceTimersByTimeAsync(100) // restart 1
    await vi.advanceTimersByTimeAsync(1000)
    await vi.advanceTimersByTimeAsync(200) // restart 2 (backoff doubles)
    await vi.advanceTimersByTimeAsync(1000)

    expect(factory.engines).toHaveLength(3)
    expect(factory.engines.every((e) => e.terminated)).toBe(true)
    expect(service.state).toBe('down')
    expect(states.at(-1)).toBe('down')
    await expect(service.analyze(START, { movetime: 100 })).rejects.toBeInstanceOf(EngineDownError)
  })

  it('recovers when restart() is called after going down', async () => {
    const { service } = await setup([{ boots: false }, { boots: false }, { boots: false }])
    await vi.advanceTimersByTimeAsync(5000)
    expect(service.state).toBe('down')

    service.restart()
    await flush()
    expect(service.state).toBe('ready')
  })
})

describe('EngineService searches', () => {
  it('sends the position and limits, streams scores, and resolves with the bestmove', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const infos: number[] = []

    const result = service.analyze(START, {
      movetime: 300,
      onInfo: (info) => infos.push(info.depth)
    })
    await flush()
    expect(engine.commands()).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      `position fen ${START}`,
      'go movetime 300'
    ])

    engine.emit('info depth 1 seldepth 1 multipv 1 score cp 20 nodes 20 pv e2e4')
    engine.emit('info depth 2 seldepth 2 multipv 1 score cp 31 nodes 80 pv d2d4 d7d5')
    engine.emit('bestmove d2d4 ponder d7d5')

    await expect(result).resolves.toEqual({
      bestmove: 'd2d4',
      ponder: 'd7d5',
      score: { kind: 'cp', value: 31 },
      depth: 2,
      pv: ['d2d4', 'd7d5']
    })
    expect(infos).toEqual([1, 2])
  })

  it("reports scores from White's point of view when Black is to move", async () => {
    const { service, factory } = await setup()
    const result = service.analyze(AFTER_E4, { depth: 5 })
    await flush()
    factory.latest().emit('info depth 5 score cp 25 pv e7e5')
    factory.latest().emit('bestmove e7e5')
    await expect(result).resolves.toMatchObject({ score: { kind: 'cp', value: -25 } })
  })

  it('runs queued searches one at a time, in order', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const first = service.analyze(START, { movetime: 100 })
    const second = service.analyze(AFTER_E4, { movetime: 100 })
    await flush()

    expect(engine.commands().filter((c) => c.startsWith('go'))).toHaveLength(1)
    engine.emit('bestmove e2e4')
    await expect(first).resolves.toMatchObject({ bestmove: 'e2e4' })
    await flush()

    expect(engine.commands().filter((c) => c.startsWith('position'))).toEqual([
      `position fen ${START}`,
      `position fen ${AFTER_E4}`
    ])
    engine.emit('bestmove e7e5')
    await expect(second).resolves.toMatchObject({ bestmove: 'e7e5' })
  })

  it('applies strength options only when they change', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()

    const a = service.analyze(START, { movetime: 100, elo: 1500 })
    await flush()
    engine.emit('bestmove e2e4')
    await a
    const b = service.analyze(AFTER_E4, { movetime: 100, elo: 1500 })
    await flush()
    engine.emit('bestmove e7e5')
    await b

    const options = engine.commands().filter((c) => c.startsWith('setoption'))
    expect(options).toEqual([
      'setoption name Skill Level value 20',
      'setoption name UCI_LimitStrength value true',
      'setoption name UCI_Elo value 1500'
    ])
  })

  it('caps the depth for low-Elo bot moves and passes searchmoves', async () => {
    const { service, factory } = await setup()
    void service.analyze(START, { movetime: 200, elo: 800, searchMoves: ['e2e4', 'd2d4'] })
    await flush()
    expect(factory.latest().commands().at(-1)).toBe('go depth 1 movetime 200 searchmoves e2e4 d2d4')
  })

  it('returns the top lines of a multi-line search, then goes back to one line', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const infos: number[] = []
    const result = service.analyze(START, {
      movetime: 300,
      multiPv: 3,
      onInfo: (info) => infos.push(info.depth)
    })
    await flush()
    expect(engine.commands()).toContain('setoption name MultiPV value 3')
    engine.emit('info depth 1 multipv 1 score cp 20 pv e2e4')
    engine.emit('info depth 1 multipv 2 score cp 15 pv d2d4')
    engine.emit('info depth 2 multipv 1 score cp 30 pv e2e4 e7e5')
    engine.emit('info depth 2 multipv 2 score cp 25 pv d2d4 d7d5')
    engine.emit('info depth 2 multipv 3 score cp 10 pv g1f3')
    engine.emit('bestmove e2e4')

    const done = await result
    // The first line is the result's own score and pv, and the only one streamed.
    expect(done).toMatchObject({ bestmove: 'e2e4', score: { value: 30 }, pv: ['e2e4', 'e7e5'] })
    expect(infos).toEqual([1, 2])
    expect(done.lines?.map((l) => [l.pv[0], l.score.value])).toEqual([
      ['e2e4', 30],
      ['d2d4', 25],
      ['g1f3', 10]
    ])

    const plain = service.analyze(START, { movetime: 100 })
    await flush()
    expect(engine.commands()).toContain('setoption name MultiPV value 1')
    engine.emit('bestmove e2e4')
    expect((await plain).lines).toBeUndefined()
  })

  it('resolves with a null bestmove when there are no legal moves', async () => {
    const { service, factory } = await setup()
    const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
    const result = service.analyze(mated, { depth: 3 })
    await flush()
    factory.latest().emit('info depth 0 score mate 0')
    factory.latest().emit('bestmove (none)')
    await expect(result).resolves.toMatchObject({ bestmove: null })
  })

  it('rejects a search with neither movetime nor depth', async () => {
    const { service } = await setup()
    await expect(service.analyze(START, {})).rejects.toThrow(/movetime or a depth/)
  })
})

describe('EngineService cancelling', () => {
  it('drops a queued search without sending it', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const controller = new AbortController()
    const first = service.analyze(START, { movetime: 100 })
    const second = service.analyze(AFTER_E4, { movetime: 100, signal: controller.signal })
    await flush()

    controller.abort()
    await expect(second).rejects.toBeInstanceOf(AbortedError)
    engine.emit('bestmove e2e4')
    await first
    await flush()
    expect(engine.commands().filter((c) => c.startsWith('position'))).toHaveLength(1)
  })

  it('stops a running search and starts the next one after the engine confirms', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const controller = new AbortController()
    const infos: number[] = []
    const running = service.analyze(START, {
      movetime: 5000,
      signal: controller.signal,
      onInfo: (i) => infos.push(i.depth)
    })
    const next = service.analyze(AFTER_E4, { movetime: 100 })
    await flush()

    controller.abort()
    expect(engine.commands().at(-1)).toBe('stop')
    engine.emit('info depth 9 score cp 10 pv e2e4') // late line from the stopped search
    await expect(running).rejects.toBeInstanceOf(AbortedError)
    expect(infos).toEqual([])

    await flush()
    expect(engine.commands().at(-1)).toBe('go movetime 100')
    engine.emit('bestmove e7e5')
    await expect(next).resolves.toMatchObject({ bestmove: 'e7e5' })
  })

  it('rejects at once when the signal is already aborted', async () => {
    const { service } = await setup()
    const controller = new AbortController()
    controller.abort()
    await expect(
      service.analyze(START, { movetime: 100, signal: controller.signal })
    ).rejects.toBeInstanceOf(AbortedError)
  })
})

describe('EngineService failures', () => {
  it('tells an overrunning search to stop and keeps its result', async () => {
    const { service, factory } = await setup()
    const engine = factory.latest()
    const result = service.analyze(START, { movetime: 300 })
    await flush()
    engine.emit('info depth 7 score cp 15 pv e2e4')

    await vi.advanceTimersByTimeAsync(800) // movetime + grace
    expect(engine.commands().at(-1)).toBe('stop')
    await expect(result).resolves.toMatchObject({ bestmove: 'e2e4', depth: 7 })
    expect(service.state).toBe('ready')
  })

  it('restarts a hung engine and fails only the stuck search', async () => {
    const { service, factory } = await setup([{ obeysStop: false }])
    const stuck = service.analyze(START, { movetime: 300 })
    const queued = service.analyze(AFTER_E4, { movetime: 100 })
    const stuckDone = expect(stuck).rejects.toBeInstanceOf(EngineTimeoutError)

    await vi.advanceTimersByTimeAsync(800 + 200) // timeout, then stop timeout
    await stuckDone
    expect(factory.engines[0].terminated).toBe(true)

    await vi.advanceTimersByTimeAsync(100) // restart delay
    expect(service.state).toBe('ready')
    const engine = factory.latest()
    expect(engine).not.toBe(factory.engines[0])
    expect(engine.commands().at(-1)).toBe('go movetime 100')
    engine.emit('bestmove e7e5')
    await expect(queued).resolves.toMatchObject({ bestmove: 'e7e5' })
  })

  it('restarts after a crash and re-sends options to the new engine', async () => {
    const { service, factory, states } = await setup()
    const first = service.analyze(START, { movetime: 100, elo: 2000 })
    const firstDone = expect(first).rejects.toBeInstanceOf(EngineCrashError)
    await flush()
    factory.latest().crash()
    await firstDone
    expect(service.state).toBe('starting')

    await vi.advanceTimersByTimeAsync(100)
    expect(service.state).toBe('ready')
    expect(states).toEqual(['ready', 'starting', 'ready'])

    const again = service.analyze(START, { movetime: 100, elo: 2000 })
    await flush()
    expect(factory.latest().commands()).toContain('setoption name UCI_Elo value 2000')
    factory.latest().emit('bestmove e2e4')
    await expect(again).resolves.toMatchObject({ bestmove: 'e2e4' })
  })

  it('goes down after repeated failures and rejects everything waiting', async () => {
    const { service, factory } = await setup([{}, { boots: false }, { boots: false }])
    factory.latest().crash()
    const waiting = service.analyze(AFTER_E4, { movetime: 100 })
    const waitingDone = expect(waiting).rejects.toBeInstanceOf(EngineDownError)

    await vi.advanceTimersByTimeAsync(100 + 1000) // restart 1 never boots
    await vi.advanceTimersByTimeAsync(200 + 1000) // restart 2 never boots
    await waitingDone
    expect(service.state).toBe('down')
    expect(factory.engines).toHaveLength(3)
  })

  it('keeps a crash count only until a search succeeds', async () => {
    const { service, factory } = await setup()
    for (let i = 0; i < 4; i++) {
      factory.latest().crash()
      await vi.advanceTimersByTimeAsync(100)
      const ok = service.analyze(START, { movetime: 100 })
      await flush()
      factory.latest().emit('bestmove e2e4')
      await ok
    }
    expect(service.state).toBe('ready')
  })

  it('ignores events from an engine it has already replaced', async () => {
    const { service, factory } = await setup()
    const old = factory.latest()
    old.crash()
    await vi.advanceTimersByTimeAsync(100)
    const result = service.analyze(START, { movetime: 100 })
    await flush()

    old.crash('late error from the dead worker')
    expect(service.state).toBe('ready')
    factory.latest().emit('bestmove e2e4')
    await expect(result).resolves.toMatchObject({ bestmove: 'e2e4' })
  })

  it('rejects waiting searches when disposed', async () => {
    const { service, factory } = await setup()
    const running = service.analyze(START, { movetime: 100 })
    const runningDone = expect(running).rejects.toBeInstanceOf(EngineDownError)
    await flush()
    service.dispose()
    await runningDone
    expect(factory.latest().terminated).toBe(true)
  })
})
