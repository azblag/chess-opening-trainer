import { useCallback, useState } from 'react'
import { evalDisplay } from '../../core/engine/evalDisplay'
import type { Color } from '../../core/game'
import { Board } from './board/Board'
import { PromotionPicker } from './board/PromotionPicker'
import { useChessGame, type PromotionPiece } from './board/useChessGame'
import { getEngine } from './engine/engine'
import { EngineReadout } from './engine/EngineReadout'
import { EvalBar } from './engine/EvalBar'
import { useEngineState, useLiveEval } from './engine/useEngine'
import { MoveList } from './panel/MoveList'
import { statusText } from './panel/statusText'
import { EngineSpikePanel } from './spike/EngineSpikePanel'

// Set by the main process when started with SMOKE_TEST=1 (see docs/adr).
const showEngineSpike = location.hash === '#engine-spike'

const NO_MOVES = new Map<string, string[]>()

function App(): React.JSX.Element {
  const game = useChessGame()
  const [orientation, setOrientation] = useState<Color>('white')
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(
    null
  )
  // Bumped to make the board redraw the real position after a cancelled promotion.
  const [syncKey, setSyncKey] = useState(0)

  const onMove = useCallback(
    (from: string, to: string) => {
      if (game.isPromotion(from, to)) setPendingPromotion({ from, to })
      else if (!game.play({ from, to })) setSyncKey((n) => n + 1)
    },
    [game]
  )

  const choosePromotion = (piece: PromotionPiece): void => {
    if (pendingPromotion) game.play({ ...pendingPromotion, promotion: piece })
    setPendingPromotion(null)
  }

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null)
    setSyncKey((n) => n + 1)
  }, [])

  const isOver = game.status.kind === 'checkmate' || game.status.kind === 'draw'

  const [showEval, setShowEval] = useState(true)
  const engineState = useEngineState()
  const live = useLiveEval(game.fen, showEval && !isOver)
  const shown = showEval ? evalDisplay(game.status, game.fen, live) : null
  const engineDown = engineState === 'down'

  return (
    <div className="trainer">
      <main className="trainer__stage">
        <div className={showEval ? 'board-row board-row--with-eval' : 'board-row'}>
          {showEval && (
            <EvalBar
              share={engineDown && !isOver ? null : (shown?.share ?? null)}
              label={engineDown && !isOver ? undefined : shown?.barLabel}
              orientation={orientation}
              dimmed={engineDown || shown?.stale}
            />
          )}
          <div className="board-frame">
            <Board
              fen={game.fen}
              orientation={orientation}
              turnColor={game.turn}
              dests={pendingPromotion ? NO_MOVES : game.dests}
              lastMove={game.lastMove}
              check={game.status.kind === 'check' || game.status.kind === 'checkmate'}
              syncKey={syncKey}
              onMove={onMove}
            />
            {pendingPromotion && (
              <PromotionPicker
                color={game.turn}
                onChoose={choosePromotion}
                onCancel={cancelPromotion}
              />
            )}
          </div>
        </div>
      </main>

      <aside className="panel">
        <header className="panel__header">
          <h1 className="panel__title">Free play</h1>
          <p className="panel__lede">Play both sides to try out a line.</p>
        </header>

        <p className={isOver ? 'panel__status panel__status--final' : 'panel__status'}>
          {statusText(game.status)}
        </p>

        <EngineReadout
          state={engineState}
          enabled={showEval}
          score={isOver ? shown?.text : shown && !shown.stale ? shown.text : undefined}
          depth={isOver || shown?.stale ? undefined : shown?.depth}
          onToggle={() => setShowEval((v) => !v)}
          onRestart={() => getEngine().restart()}
        />

        <MoveList sans={game.sans} />

        <div className="panel__controls">
          <button onClick={game.undo} disabled={game.sans.length === 0}>
            Undo move
          </button>
          <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
            Flip board
          </button>
          <button onClick={game.reset} disabled={game.sans.length === 0}>
            New game
          </button>
        </div>
      </aside>

      {showEngineSpike && <EngineSpikePanel />}
    </div>
  )
}

export default App
