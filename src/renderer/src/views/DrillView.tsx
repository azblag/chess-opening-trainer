import { useCallback, useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import {
  chooseReply,
  drillMoves,
  playBotMove,
  playUserMove,
  showHint,
  startDrill,
  type DrillState
} from '../../../core/drill/drill'
import { gameStatus, isPromotionMove, legalDests, turnColor } from '../../../core/game'
import { Board } from '../board/Board'
import { PromotionPicker } from '../board/PromotionPicker'
import type { PromotionPiece } from '../board/useChessGame'
import { useEvalPanel } from '../engine/useEvalPanel'
import { MoveList } from '../panel/MoveList'
import type { LoadedRepertoire } from '../repertoire/useRepertoire'
import { TrainerLayout } from './TrainerLayout'

/** Long enough to see the user's move land before the bot answers. */
const BOT_REPLY_MS = 550

const NO_MOVES = new Map<string, string[]>()

const sideName = (c: 'white' | 'black'): string => (c === 'white' ? 'White' : 'Black')

/** Play your side of an opening; the bot answers from the book. */
export function DrillView({
  repertoire,
  modeSwitch
}: {
  repertoire: LoadedRepertoire
  modeSwitch: React.ReactNode
}): React.JSX.Element {
  const { tree, summary: opening } = repertoire
  const [drill, setDrill] = useState<DrillState>(() => startDrill(tree))
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(
    null
  )
  // Bumped to put a rejected move back: the position itself hasn't changed.
  const [syncKey, setSyncKey] = useState(0)

  const { node, phase } = drill
  const chess = useMemo(() => new Chess(node.fen), [node])
  const status = useMemo(() => gameStatus(chess), [chess])
  const dests = useMemo(
    () => (phase === 'user' && !pendingPromotion ? legalDests(chess) : NO_MOVES),
    [chess, phase, pendingPromotion]
  )
  const lastMove = node.uci
    ? ([node.uci.slice(0, 2), node.uci.slice(2, 4)] as [string, string])
    : undefined
  const arrows = useMemo(
    () => drill.hint.map((n) => ({ from: n.uci!.slice(0, 2), to: n.uci!.slice(2, 4) })),
    [drill.hint]
  )

  // The bot answers after a short pause.
  useEffect(() => {
    if (phase !== 'bot') return
    const reply = chooseReply(node)
    const timer = setTimeout(
      () => setDrill((d) => (d.node === node ? playBotMove(tree, d, reply) : d)),
      BOT_REPLY_MS
    )
    return () => clearTimeout(timer)
  }, [phase, node, tree])

  const submit = useCallback(
    (move: { from: string; to: string; promotion?: PromotionPiece }) => {
      const next = playUserMove(tree, drill, move)
      setDrill(next)
      if (next.node === drill.node) setSyncKey((n) => n + 1)
    },
    [tree, drill]
  )

  const onMove = useCallback(
    (from: string, to: string) => {
      if (isPromotionMove(chess, from, to)) setPendingPromotion({ from, to })
      else submit({ from, to })
    },
    [chess, submit]
  )

  const choosePromotion = (piece: PromotionPiece): void => {
    if (pendingPromotion) submit({ ...pendingPromotion, promotion: piece })
    setPendingPromotion(null)
  }

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null)
    setSyncKey((n) => n + 1)
  }, [])

  const restart = (): void => {
    setPendingPromotion(null)
    setDrill(startDrill(tree))
  }

  const evalPanel = useEvalPanel(node.fen, status, opening.color, false)
  const opponent = opening.color === 'white' ? 'black' : 'white'

  const statusLine =
    phase === 'done'
      ? 'Line complete'
      : phase === 'user'
        ? `Your move as ${sideName(opening.color)}`
        : `${sideName(opponent)} is replying`

  return (
    <TrainerLayout
      evalBar={evalPanel.bar}
      board={
        <>
          <Board
            fen={node.fen}
            orientation={opening.color}
            turnColor={turnColor(chess)}
            dests={dests}
            lastMove={lastMove}
            check={chess.inCheck()}
            syncKey={syncKey}
            arrows={arrows}
            onMove={onMove}
          />
          {pendingPromotion && (
            <PromotionPicker
              color={opening.color}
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
            <h1 className="panel__title">{opening.name}</h1>
            {opening.description && <p className="panel__lede">{opening.description}</p>}
          </header>

          <p className={phase === 'done' ? 'panel__status panel__status--final' : 'panel__status'}>
            {statusLine}
          </p>

          <Feedback drill={drill} />

          {evalPanel.readout}

          <MoveList sans={drillMoves(tree, drill)} />

          <div className="panel__controls">
            <button onClick={() => setDrill(showHint)} disabled={phase !== 'user'}>
              Show move
            </button>
            <button onClick={restart}>{phase === 'done' ? 'Drill again' : 'Restart line'}</button>
          </div>
        </>
      }
    />
  )
}

function Feedback({ drill }: { drill: DrillState }): React.JSX.Element {
  const { feedback, phase, mistakes } = drill
  let content: React.ReactNode = null
  let tone = ''

  if (phase === 'done') {
    tone = mistakes === 0 ? 'correct' : ''
    content =
      mistakes === 0
        ? 'Every move from memory. Well played.'
        : `Finished with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.`
  } else if (feedback?.kind === 'correct') {
    tone = 'correct'
    content = (
      <>
        <span className="feedback__mark" aria-hidden="true">
          ✓
        </span>
        <span className="feedback__san">{feedback.san}</span> is in your book.
      </>
    )
  } else if (feedback?.kind === 'wrong') {
    tone = 'wrong'
    content = (
      <>
        <span className="feedback__mark" aria-hidden="true">
          ✗
        </span>
        <span className="feedback__san">{feedback.san}</span> isn’t in your book. Try again.
      </>
    )
  } else if (feedback?.kind === 'hint') {
    const moves = feedback.sans
    content = (
      <>
        {moves.length === 1 ? 'Your book move is ' : 'Your book moves are '}
        {moves.map((san, i) => (
          <span key={san}>
            {i > 0 && (i === moves.length - 1 ? ' or ' : ', ')}
            <span className="feedback__san">{san}</span>
          </span>
        ))}
        .
      </>
    )
  }

  return (
    <p className={`feedback${tone ? ` feedback--${tone}` : ''}`} aria-live="polite">
      {content}
    </p>
  )
}
