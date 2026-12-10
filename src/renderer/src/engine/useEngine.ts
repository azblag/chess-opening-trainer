import { useEffect, useState, useSyncExternalStore } from 'react'
import type { EngineState } from '../../../core/engine/EngineService'
import type { Score } from '../../../core/engine/uci'
import { getEngine } from './engine'

/** How long the live eval keeps thinking about a position. */
export const LIVE_EVAL_MS = 2500

export function useEngineState(): EngineState {
  return useSyncExternalStore(
    (onChange) => getEngine().subscribe(onChange),
    () => getEngine().state
  )
}

export interface LiveEval {
  fen: string
  score: Score
  depth: number
  bestmove?: string
}

/**
 * Analyses the position while `enabled`, updating as the search deepens. When the
 * position changes the old search is cancelled; the last eval stays available (with
 * its own `fen`) until the new one arrives, so the bar doesn't flicker back to even.
 */
export function useLiveEval(fen: string, enabled: boolean): LiveEval | null {
  const state = useEngineState()
  const [result, setResult] = useState<LiveEval | null>(null)

  useEffect(() => {
    if (!enabled || state !== 'ready') return
    const controller = new AbortController()
    getEngine()
      .analyze(fen, {
        movetime: LIVE_EVAL_MS,
        signal: controller.signal,
        onInfo: (info) =>
          setResult({ fen, score: info.score, depth: info.depth, bestmove: info.pv[0] })
      })
      .catch(() => {
        // Cancelled, or the engine failed; useEngineState reports the latter.
      })
    return () => controller.abort()
  }, [fen, enabled, state])

  return enabled ? result : null
}
