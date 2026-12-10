// A scriptable stand-in for a Stockfish worker, for tests.

import type { EngineTransport } from './EngineService'

export interface FakeEngineBehaviour {
  /** Answer `uci` and `isready` (default true). False simulates a hung load. */
  boots?: boolean
  /** Answer `stop` with a bestmove (default true). False simulates a hung search. */
  obeysStop?: boolean
}

export class FakeEngine implements EngineTransport {
  readonly sent: string[] = []
  terminated = false
  private lineListener: (line: string) => void = () => {}
  private errorListener: (message: string) => void = () => {}

  constructor(private readonly behaviour: FakeEngineBehaviour = {}) {}

  send(command: string): void {
    if (this.terminated) throw new Error('send after terminate')
    this.sent.push(command)
    if (this.behaviour.boots === false) return
    if (command === 'uci') {
      queueMicrotask(() => {
        this.emit('id name Fakefish')
        this.emit('uciok')
      })
    } else if (command === 'isready') queueMicrotask(() => this.emit('readyok'))
    else if (command === 'stop' && this.behaviour.obeysStop !== false)
      queueMicrotask(() => this.emit('bestmove e2e4'))
  }

  onLine(listener: (line: string) => void): void {
    this.lineListener = listener
  }

  onError(listener: (message: string) => void): void {
    this.errorListener = listener
  }

  terminate(): void {
    this.terminated = true
  }

  /** Makes the engine print a line. */
  emit(line: string): void {
    if (!this.terminated) this.lineListener(line)
  }

  crash(message = 'RuntimeError: unreachable'): void {
    this.errorListener(message)
  }

  /** The commands sent since the last `uci`/`isready` handshake, minus the handshake. */
  commands(): string[] {
    return this.sent.filter((c) => c !== 'uci' && c !== 'isready')
  }
}

/** A factory that hands out fake engines and remembers each one. */
export function fakeEngineFactory(behaviours: FakeEngineBehaviour[] = []): {
  create: () => FakeEngine
  engines: FakeEngine[]
  latest: () => FakeEngine
} {
  const engines: FakeEngine[] = []
  return {
    engines,
    create: () => {
      const engine = new FakeEngine(behaviours[engines.length] ?? {})
      engines.push(engine)
      return engine
    },
    latest: () => engines[engines.length - 1]
  }
}
