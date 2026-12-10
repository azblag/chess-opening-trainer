// The app's one Stockfish engine, running in a Web Worker.

import { EngineService, type EngineTransport } from '../../../core/engine/EngineService'

/** Lite single-threaded build: see docs/adr/0001. */
export const ENGINE_BUILD = 'stockfish-19-lite-single'

export function createWorkerTransport(build = ENGINE_BUILD): EngineTransport {
  // Served from src/renderer/public/stockfish (copied there by scripts/copy-engine.mjs).
  const worker = new Worker(new URL(`stockfish/${build}.js`, document.baseURI))
  return {
    send: (command) => worker.postMessage(command),
    onLine: (listener) => {
      worker.onmessage = (event: MessageEvent) => listener(String(event.data))
    },
    onError: (listener) => {
      worker.onerror = (event) => {
        event.preventDefault()
        listener(event.message || 'the engine worker failed to load')
      }
      worker.onmessageerror = () => listener('the engine sent an unreadable message')
    },
    terminate: () => worker.terminate()
  }
}

let engine: EngineService | null = null

export function getEngine(): EngineService {
  engine ??= new EngineService(() => createWorkerTransport())
  return engine
}

// Vite hot reload would otherwise leave the old worker running.
import.meta.hot?.dispose(() => {
  engine?.dispose()
  engine = null
})
