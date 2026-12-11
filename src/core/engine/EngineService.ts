// A small UCI client for Stockfish. It owns one engine process (a Web Worker in the
// app, a fake in tests), runs searches one at a time from a queue, and restarts the
// engine when it crashes or hangs. After too many failures in a row it reports
// "down" so callers can fall back to book-only behaviour.

import { FULL_STRENGTH, strengthSettings } from './strength'
import { parseBestmove, parseInfo, sideToMove, type Score, type SearchInfo } from './uci'

/** The line-based pipe to an engine. The app wraps a Worker; tests use a fake. */
export interface EngineTransport {
  send(command: string): void
  /** Called for each line the engine prints. */
  onLine(listener: (line: string) => void): void
  /** Called if the engine dies (a worker error, a failed load). */
  onError(listener: (message: string) => void): void
  terminate(): void
}

export type EngineState = 'starting' | 'ready' | 'down'

export interface AnalyzeOptions {
  /** Think for this long. At least one of movetime and depth is needed. */
  movetime?: number
  depth?: number
  /** Play at this strength (bot moves). Omit for full-strength analysis. */
  elo?: number
  /** Search this many lines (the best moves, best first); 1 when omitted. */
  multiPv?: number
  /** Only consider these UCI moves. */
  searchMoves?: string[]
  /** Called with each new score of the first line while the search runs. */
  onInfo?: (info: SearchInfo) => void
  /** Cancels a queued search, or stops a running one early. */
  signal?: AbortSignal
}

export interface AnalysisResult {
  /** Null when the side to move has no legal moves. */
  bestmove: string | null
  ponder?: string
  /** Last score seen, from White's point of view. Missing if the search was too short. */
  score?: Score
  depth: number
  pv: string[]
  /** For a multi-line search: the last report of each line, best first. */
  lines?: SearchInfo[]
}

export class EngineDownError extends Error {
  constructor(message = 'The engine is not available') {
    super(message)
    this.name = 'EngineDownError'
  }
}

export class EngineCrashError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EngineCrashError'
  }
}

export class EngineTimeoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EngineTimeoutError'
  }
}

export class AbortedError extends Error {
  constructor() {
    super('The search was cancelled')
    this.name = 'AbortError'
  }
}

export interface EngineServiceOptions {
  /** How long the engine may take to load and answer `uci` + `isready`. */
  startupTimeoutMs?: number
  /** Extra time allowed past `movetime` before the engine is told to stop. */
  searchGraceMs?: number
  /** Time limit for searches given only a depth. */
  depthSearchTimeoutMs?: number
  /** How long to wait for `bestmove` after `stop` before declaring the engine hung. */
  stopTimeoutMs?: number
  /** Failed starts or crashes in a row before giving up and reporting "down". */
  maxRestarts?: number
  /** Delay before the first restart; doubles each time. */
  restartDelayMs?: number
}

const DEFAULTS: Required<EngineServiceOptions> = {
  startupTimeoutMs: 15_000,
  searchGraceMs: 2_000,
  depthSearchTimeoutMs: 20_000,
  stopTimeoutMs: 1_000,
  maxRestarts: 3,
  restartDelayMs: 250
}

interface Job {
  fen: string
  options: AnalyzeOptions
  resolve: (result: AnalysisResult) => void
  reject: (error: Error) => void
  removeAbortListener?: () => void
  // Set while the job runs:
  last?: SearchInfo
  /** Each line of a multi-line search, by its number. */
  lines?: Map<number, SearchInfo>
  stopping?: boolean
  /** The caller cancelled; the job ends once the engine confirms with a bestmove. */
  aborted?: boolean
  timer?: ReturnType<typeof setTimeout>
}

type FailureKind = 'crash' | 'timeout'

type Listener = (state: EngineState) => void

export class EngineService {
  private readonly config: Required<EngineServiceOptions>
  private transport: EngineTransport | null = null
  /** Bumped on each start so events from a dead engine are ignored. */
  private generation = 0
  private _state: EngineState = 'starting'
  private readonly listeners = new Set<Listener>()
  private readonly queue: Job[] = []
  private running: Job | null = null
  private failures = 0
  private startupTimer?: ReturnType<typeof setTimeout>
  private restartTimer?: ReturnType<typeof setTimeout>
  /** UCI option values the current engine has been sent. */
  private applied = new Map<string, string>()
  private disposed = false

  constructor(
    private readonly createTransport: () => EngineTransport,
    options: EngineServiceOptions = {}
  ) {
    this.config = { ...DEFAULTS, ...options }
    this.start()
  }

  get state(): EngineState {
    return this._state
  }

  /** Calls the listener on every state change. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Queues a search of the position. Rejects at once if the engine is down. */
  analyze(fen: string, options: AnalyzeOptions): Promise<AnalysisResult> {
    if (options.movetime === undefined && options.depth === undefined) {
      return Promise.reject(new Error('analyze needs a movetime or a depth'))
    }
    if (this.disposed || this._state === 'down') return Promise.reject(new EngineDownError())
    if (options.signal?.aborted) return Promise.reject(new AbortedError())

    return new Promise((resolve, reject) => {
      const job: Job = { fen, options, resolve, reject }
      const signal = options.signal
      if (signal) {
        const onAbort = (): void => this.abort(job)
        signal.addEventListener('abort', onAbort, { once: true })
        job.removeAbortListener = () => signal.removeEventListener('abort', onAbort)
      }
      this.queue.push(job)
      this.pump()
    })
  }

  /** Tries again after the engine was reported down. */
  restart(): void {
    if (this.disposed) return
    this.failures = 0
    clearTimeout(this.restartTimer)
    this.start()
  }

  /** Stops the engine for good and rejects anything still waiting. */
  dispose(): void {
    this.disposed = true
    clearTimeout(this.restartTimer)
    this.stopEngine()
    const error = new EngineDownError('The engine was shut down')
    if (this.running) {
      const job = this.running
      this.running = null
      this.finish(job)
      job.reject(error)
    }
    this.failAll(error)
  }

  // ---- Lifecycle ----

  private start(): void {
    this.stopEngine()
    const generation = ++this.generation
    // A fresh engine searches one line until told otherwise.
    this.applied = new Map([['MultiPV', '1']])
    this.setState('starting')

    let transport: EngineTransport
    try {
      transport = this.createTransport()
    } catch (e) {
      this.fail('crash', `could not start the engine: ${String(e)}`)
      return
    }
    this.transport = transport

    let sawUciOk = false
    transport.onLine((line) => {
      if (generation !== this.generation) return
      if (this._state === 'starting') {
        if (line === 'uciok') {
          sawUciOk = true
          transport.send('isready')
        } else if (line === 'readyok' && sawUciOk) {
          clearTimeout(this.startupTimer)
          this.setState('ready')
          this.pump()
        }
      } else {
        this.handleLine(line)
      }
    })
    transport.onError((message) => {
      if (generation === this.generation) this.fail('crash', `engine crashed: ${message}`)
    })

    this.startupTimer = setTimeout(
      () => this.fail('timeout', `engine did not start within ${this.config.startupTimeoutMs} ms`),
      this.config.startupTimeoutMs
    )
    transport.send('uci')
  }

  private stopEngine(): void {
    clearTimeout(this.startupTimer)
    this.generation++
    if (this.transport) {
      try {
        this.transport.terminate()
      } catch {
        // Already gone.
      }
      this.transport = null
    }
  }

  /** The engine crashed, hung or failed to start: end the current search and restart. */
  private fail(kind: FailureKind, reason: string): void {
    this.stopEngine()
    const job = this.running
    if (job) {
      this.running = null
      this.finish(job)
      job.reject(
        job.aborted
          ? new AbortedError()
          : kind === 'timeout'
            ? new EngineTimeoutError(reason)
            : new EngineCrashError(reason)
      )
    }

    this.failures++
    if (this.failures > this.config.maxRestarts) {
      this.setState('down')
      this.failAll(new EngineDownError(`The engine is not available (${reason})`))
      return
    }
    this.setState('starting')
    const delay = this.config.restartDelayMs * 2 ** (this.failures - 1)
    this.restartTimer = setTimeout(() => this.start(), delay)
  }

  private setState(state: EngineState): void {
    if (state === this._state) return
    this._state = state
    for (const listener of this.listeners) listener(state)
  }

  private failAll(error: Error): void {
    for (const job of this.queue.splice(0)) {
      this.finish(job)
      job.reject(error)
    }
  }

  // ---- Searching ----

  private pump(): void {
    if (this._state !== 'ready' || this.running || !this.transport) return
    const job = this.queue.shift()
    if (!job) return

    const { options } = job
    const strength = options.elo === undefined ? FULL_STRENGTH : strengthSettings(options.elo)
    const lines = String(Math.max(1, Math.floor(options.multiPv ?? 1)))
    for (const [name, value] of [...strength.options, ['MultiPV', lines] as const]) {
      if (this.applied.get(name) !== value) {
        this.transport.send(`setoption name ${name} value ${value}`)
        this.applied.set(name, value)
      }
    }

    const depths = [options.depth, strength.depth].filter((d): d is number => d !== undefined)
    let go = 'go'
    if (depths.length) go += ` depth ${Math.min(...depths)}`
    if (options.movetime !== undefined) go += ` movetime ${options.movetime}`
    if (options.searchMoves?.length) go += ` searchmoves ${options.searchMoves.join(' ')}`

    this.running = job
    this.transport.send(`position fen ${job.fen}`)
    this.transport.send(go)

    const limit =
      options.movetime !== undefined
        ? options.movetime + this.config.searchGraceMs
        : this.config.depthSearchTimeoutMs
    job.timer = setTimeout(() => this.requestStop(job), limit)
  }

  private handleLine(line: string): void {
    const job = this.running
    if (!job) return

    const info = parseInfo(line, sideToMove(job.fen))
    if (info) {
      if ((job.options.multiPv ?? 1) > 1) {
        job.lines ??= new Map()
        job.lines.set(info.multipv ?? 1, info)
      }
      if (info.multipv === undefined) {
        job.last = info
        if (!job.aborted) job.options.onInfo?.(info)
      }
      return
    }

    const best = parseBestmove(line)
    if (!best) return
    this.running = null
    this.finish(job)
    this.failures = 0
    if (job.aborted) job.reject(new AbortedError())
    else
      job.resolve({
        bestmove: best.bestmove,
        ...(best.ponder ? { ponder: best.ponder } : {}),
        ...(job.last ? { score: job.last.score } : {}),
        depth: job.last?.depth ?? 0,
        pv: job.last?.pv ?? [],
        ...(job.lines
          ? { lines: [...job.lines].sort(([a], [b]) => a - b).map(([, line]) => line) }
          : {})
      })
    this.pump()
  }

  /** Asks the engine to stop; if no `bestmove` follows in time, it is treated as hung. */
  private requestStop(job: Job): void {
    if (job.stopping || this.running !== job) return
    job.stopping = true
    clearTimeout(job.timer)
    this.transport?.send('stop')
    job.timer = setTimeout(() => {
      if (this.running === job)
        this.fail('timeout', `engine did not stop within ${this.config.stopTimeoutMs} ms`)
    }, this.config.stopTimeoutMs)
  }

  private abort(job: Job): void {
    const queued = this.queue.indexOf(job)
    if (queued >= 0) {
      this.queue.splice(queued, 1)
      this.finish(job)
      job.reject(new AbortedError())
    } else if (this.running === job) {
      // The engine still prints a bestmove after `stop`; the job ends when it does.
      job.aborted = true
      this.requestStop(job)
    }
  }

  private finish(job: Job): void {
    job.removeAbortListener?.()
    clearTimeout(job.timer)
  }
}
