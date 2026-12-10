// Task 3 spike: can Stockfish WASM run in a Web Worker inside Electron, and does the
// multi-threaded build work? Throwaway code; EngineService (task 6) replaces it.

export interface SpikeResult {
  build: string
  threads: number
  ok: boolean
  loadMs?: number
  searchMs?: number
  depth?: number
  nps?: number
  bestmove?: string
  eloOption?: string
  skillOption?: string
  error?: string
}

const SEARCH_MS = 500
const TIMEOUT_MS = 20_000

function runBuild(build: string, threads: number): Promise<SpikeResult> {
  return new Promise((resolve) => {
    const result: SpikeResult = { build, threads, ok: false }
    const start = performance.now()
    let searchStart = 0
    let worker: Worker

    const finish = (error?: string): void => {
      clearTimeout(timer)
      worker?.terminate()
      if (error) result.error = error
      resolve(result)
    }
    const timer = setTimeout(() => finish(`timed out after ${TIMEOUT_MS} ms`), TIMEOUT_MS)

    try {
      worker = new Worker(new URL(`stockfish/${build}.js`, document.baseURI))
    } catch (e) {
      finish(`new Worker failed: ${String(e)}`)
      return
    }

    worker.onerror = (e) => finish(`worker error: ${e.message || 'unknown (often a failed load)'}`)

    worker.onmessage = (e: MessageEvent<string>) => {
      const line = String(e.data)
      if (line.startsWith('option name UCI_Elo')) result.eloOption = line
      else if (line.startsWith('option name Skill Level')) result.skillOption = line
      else if (line === 'uciok') {
        if (threads > 1) worker.postMessage(`setoption name Threads value ${threads}`)
        worker.postMessage('isready')
      } else if (line === 'readyok') {
        result.loadMs = Math.round(performance.now() - start)
        searchStart = performance.now()
        worker.postMessage('position startpos')
        worker.postMessage(`go movetime ${SEARCH_MS}`)
      } else if (line.startsWith('info depth')) {
        const depth = /\bdepth (\d+)/.exec(line)
        const nps = /\bnps (\d+)/.exec(line)
        if (depth) result.depth = Number(depth[1])
        if (nps) result.nps = Number(nps[1])
      } else if (line.startsWith('bestmove')) {
        result.searchMs = Math.round(performance.now() - searchStart)
        result.bestmove = line.split(' ')[1]
        result.ok = true
        finish()
      }
    }

    worker.postMessage('uci')
  })
}

let pending: Promise<SpikeResult[]> | null = null

// Cached so React StrictMode's double effect in dev doesn't run it twice.
export function runEngineSpike(): Promise<SpikeResult[]> {
  pending ??= runAll()
  return pending
}

async function runAll(): Promise<SpikeResult[]> {
  console.log(`[spike] href=${location.href} secureContext=${String(isSecureContext)}`)
  try {
    const res = await fetch(location.href)
    console.log(
      `[spike] page headers: COOP=${res.headers.get('cross-origin-opener-policy')} COEP=${res.headers.get('cross-origin-embedder-policy')}`
    )
  } catch (e) {
    console.log(`[spike] header check failed: ${String(e)}`)
  }
  console.log(`[spike] crossOriginIsolated=${String(globalThis.crossOriginIsolated)}`)
  const results: SpikeResult[] = []
  for (const [build, threads] of [
    ['stockfish-19-lite-single', 1],
    ['stockfish-19-lite', 4]
  ] as const) {
    const r = await runBuild(build, threads)
    console.log(`[spike] ${JSON.stringify(r)}`)
    results.push(r)
  }
  console.log('[spike] done')
  return results
}
