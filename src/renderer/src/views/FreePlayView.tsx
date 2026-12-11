import { useCallback, useState } from 'react'
import type { Color } from '../../../core/game'
import { Board } from '../board/Board'
import { PromotionPicker } from '../board/PromotionPicker'
import { useChessGame, type PromotionPiece } from '../board/useChessGame'
import { useEvalPanel } from '../engine/useEvalPanel'
import { useMoveBrowser } from '../board/useMoveBrowser'
import { useUndoKey } from '../board/useUndoKey'
import { MoveList } from '../panel/MoveList'
import { statusText } from '../panel/statusText'
import { TrainerLayout } from './TrainerLayout'

const NO_MOVES = new Map<string, string[]>()

/** Play both sides by hand, with the eval bar on. */
export function FreePlayView({ modeSwitch }: { modeSwitch: React.ReactNode }): React.JSX.Element {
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

  useUndoKey(game.undo, !pendingPromotion)
  const browse = useMoveBrowser(game.sans, !pendingPromotion)
  const browsing = browse.ply !== null

  const isOver = game.status.kind === 'checkmate' || game.status.kind === 'draw'
  const evalPanel = useEvalPanel(game.fen, game.status, orientation, true)

  return (
    <TrainerLayout
      evalBar={evalPanel.bar}
      board={
        <>
          <Board
            fen={browsing ? browse.fen! : game.fen}
            orientation={orientation}
            turnColor={game.turn}
            dests={pendingPromotion || browsing ? NO_MOVES : game.dests}
            lastMove={browsing ? browse.lastMove : game.lastMove}
            check={
              browsing
                ? browse.check
                : game.status.kind === 'check' || game.status.kind === 'checkmate'
            }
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
        </>
      }
      panel={
        <>
          {modeSwitch}
          <header className="panel__header">
            <h1 className="panel__title">Free play</h1>
            <p className="panel__lede">Play both sides to try out a line.</p>
          </header>

          <p className={isOver ? 'panel__status panel__status--final' : 'panel__status'}>
            {statusText(game.status)}
          </p>

          {evalPanel.readout}

          <MoveList sans={game.sans} viewing={browse.ply} onSelect={browse.go} />

          <div className="panel__controls">
            <button onClick={game.undo} disabled={game.sans.length === 0} title="Ctrl+Z">
              Undo move
            </button>
            <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
              Flip board
            </button>
            <button onClick={game.reset} disabled={game.sans.length === 0}>
              New game
            </button>
          </div>
        </>
      }
    />
  )
}
