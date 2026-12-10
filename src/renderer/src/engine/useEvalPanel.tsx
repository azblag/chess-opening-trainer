import { useState } from 'react'
import { evalDisplay } from '../../../core/engine/evalDisplay'
import type { Color, GameStatus } from '../../../core/game'
import { getEngine } from './engine'
import { EngineReadout } from './EngineReadout'
import { EvalBar } from './EvalBar'
import { useEngineState, useLiveEval } from './useEngine'

export interface EvalPanel {
  showEval: boolean
  /** The bar for beside the board, or null when hidden. */
  bar: React.JSX.Element | null
  /** The engine line for the side panel. */
  readout: React.JSX.Element
}

/** The eval bar and its panel readout for a position, with the show/hide switch. */
export function useEvalPanel(
  fen: string,
  status: GameStatus,
  orientation: Color,
  initiallyShown: boolean,
  /** Stops the live search for now (the engine is needed elsewhere). */
  paused = false
): EvalPanel {
  const [showEval, setShowEval] = useState(initiallyShown)
  const engineState = useEngineState()
  const isOver = status.kind === 'checkmate' || status.kind === 'draw'
  const live = useLiveEval(fen, showEval && !isOver && !paused)
  const shown = showEval ? evalDisplay(status, fen, live) : null
  const noEval = engineState === 'down' && !isOver

  const bar = showEval ? (
    <EvalBar
      share={noEval ? null : (shown?.share ?? null)}
      label={noEval ? undefined : shown?.barLabel}
      orientation={orientation}
      dimmed={engineState === 'down' || shown?.stale}
    />
  ) : null

  const readout = (
    <EngineReadout
      state={engineState}
      enabled={showEval}
      score={isOver ? shown?.text : shown && !shown.stale ? shown.text : undefined}
      depth={isOver || shown?.stale ? undefined : shown?.depth}
      onToggle={() => setShowEval((v) => !v)}
      onRestart={() => getEngine().restart()}
    />
  )

  return { showEval, bar, readout }
}
