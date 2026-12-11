import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { coachVerdict, formatPawns, type Verdict } from '../../../core/coach/verdict'
import { AbortedError } from '../../../core/engine/EngineService'
import { scoreToCp } from '../../../core/judge/moveJudge'
import {
  EVAL_CAP_CP,
  MARK_GLYPH,
  reviewGame,
  type Classification,
  type ReviewedMove
} from '../../../core/review/reviewClassifier'
import { gameStatus, isPromotionMove, legalDests, turnColor, type Color } from '../../../core/game'
import {
  canUndoSpar,
  endSpar,
  playOn,
  playSparBotMove,
  playSparUserMove,
  sparFen,
  startSpar,
  undoSpar,
  type SparEnd,
  type SparMove,
  type SparState
} from '../../../core/spar/spar'
import { Board, type BoardArrow } from '../board/Board'
import { PromotionPicker } from '../board/PromotionPicker'
import type { PromotionPiece } from '../board/useChessGame'
import { getEngine } from '../engine/engine'
import { useEngineState } from '../engine/useEngine'
import { useEvalPanel } from '../engine/useEvalPanel'
import { useMoveBrowser } from '../board/useMoveBrowser'
import { useUndoKey } from '../board/useUndoKey'
import { MoveList } from '../panel/MoveList'
import { ReviewPanel } from '../review/ReviewPanel'
import { useGameReview } from '../review/useGameReview'
import { TrainerLayout } from './TrainerLayout'

/** How long the bot thinks, and the least time before its move shows. */
const BOT_MOVETIME_MS = 400
const BOT_MIN_DELAY_MS = 550
/** How long a "Show best move" search runs, at full strength. */
const BEST_MOVE_MS = 600
/** Each of the two searches that check the user's last move ("Show my best move"). */
const COACH_MS = 300

/** The search of the final position for a coached spar's verdict. */
const VERDICT_MS = 400

const NO_MOVES = new Map<string, string[]>()
const NO_ARROWS: BoardArrow[] = []

const sideName = (c: Color): string => (c === 'white' ? 'White' : 'Black')

/** A coached spar: it starts from a reply outside the book that the user chose. */
export interface CoachStart {
  replySan: string
  /** The eval right after the reply, from the user's side (centipawns). Searched for at the start when missing. */
  afterCp?: number
  /** For a known trap: its name, and how to punish it. */
  name?: string
  note?: string
}

interface Props {
  /** The finished book line, from the start position. */
  bookSans: readonly string[]
  /** The book's note per move, kept in the move list. */
  bookNotes: readonly (string | null | undefined)[]
  userColor: Color
  userMoves: number
  botElo: number
  /** Set for a coached spar. */
  coach?: CoachStart
  /** After each costly move, offer the better one (the "Show my best move" setting). */
  showBestMove: boolean
  title: string
  modeSwitch: React.ReactNode
  /** Back to drilling the opening. */
  onExit(): void
}

/** Play on from the end of a book line against the engine at the chosen strength. */
export function SparView(props: Props): React.JSX.Element {
  const { bookSans, bookNotes, userColor, userMoves, botElo, showBestMove, title, modeSwitch } =
    props
  const { onExit, coach: coaching } = props
  const [spar, setSpar] = useState<SparState>(() => startSpar(bookSans, userColor, userMoves))
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(
    null
  )
  const [syncKey, setSyncKey] = useState(0)
  // The finished spar whose "play to the end?" popup was closed without choosing.
  const [dismissed, setDismissed] = useState<SparState | null>(null)
  // The full-strength best move, for the position it was found in.
  const [best, setBest] = useState<{ fen: string; uci: string } | 'searching' | null>(null)
  // Bumped by "Spar again": a new game to save, not an update of the last one.
  const [gameKey, setGameKey] = useState(0)
  // The reviewed move shown on the board (its index in the spar's moves).
  const [selected, setSelected] = useState<number | null>(null)

  const review = useGameReview(spar, botElo, gameKey)
  const engineDown = useEngineState() === 'down'

  // "Show my best move": each user move is checked once the bot has its turn.
  const lastUser = useMemo(() => spar.moves.findLast((m) => m.by === 'user'), [spar.moves])
  const [coach, setCoach] = useState<{ of: SparMove; move: ReviewedMove } | null>(null)
  const coached = showBestMove && lastUser && coach?.of === lastUser ? coach.move : null
  const checking = showBestMove && !!lastUser && !coached && !engineDown
  // The checked move's position, shown on the board on request.
  const [peek, setPeek] = useState<ReviewedMove | null>(null)

  useEffect(() => {
    if (!checking || !lastUser) return
    const controller = new AbortController()
    const index = spar.moves.indexOf(lastUser)
    reviewGame(
      {
        startFen: index > 0 ? spar.moves[index - 1].fen : spar.startFen,
        firstPly: spar.bookSans.length + index,
        userColor: spar.userColor,
        moves: [lastUser]
      },
      getEngine(),
      { movetime: COACH_MS, signal: controller.signal }
    )
      .then(([move]) => {
        if (!controller.signal.aborted) setCoach({ of: lastUser, move: { ...move, index } })
      })
      .catch(() => {
        // No verdict for this move.
      })
    return () => controller.abort()
  }, [checking, lastUser, spar])

  // The eval right after the reply, when the picker didn't have one (a trap).
  const [measured, setMeasured] = useState<{ of: CoachStart; cp: number } | null>(null)
  const afterCp =
    coaching?.afterCp ?? (measured && measured.of === coaching ? measured.cp : undefined)
  const startFen = spar.startFen
  useEffect(() => {
    if (!coaching || coaching.afterCp !== undefined) return
    const controller = new AbortController()
    const sign = userColor === 'white' ? 1 : -1
    getEngine()
      .analyze(startFen, { movetime: VERDICT_MS, signal: controller.signal })
      .then((result) => {
        if (!result.score) return
        const cp = Math.max(-EVAL_CAP_CP, Math.min(EVAL_CAP_CP, scoreToCp(result.score)))
        setMeasured({ of: coaching, cp: sign * cp })
      })
      .catch(() => {
        // No verdict without the engine.
      })
    return () => controller.abort()
  }, [coaching, startFen, userColor])

  // A coached spar ends with a verdict: did the user keep the edge the reply gave?
  const [verdict, setVerdict] = useState<{ of: SparState; verdict: Verdict } | null>(null)
  const verdictShown = coaching && verdict?.of === spar ? verdict.verdict : null
  useEffect(() => {
    if (afterCp === undefined || spar.phase !== 'over' || spar.end?.kind === 'engine') return
    const sign = spar.userColor === 'white' ? 1 : -1
    const settle = (whiteCp: number): void =>
      setVerdict({ of: spar, verdict: coachVerdict(afterCp, sign * whiteCp) })
    const finalFen = sparFen(spar)
    const status = gameStatus(new Chess(finalFen))
    if (status.kind === 'checkmate') {
      settle(status.winner === 'white' ? EVAL_CAP_CP : -EVAL_CAP_CP)
      return
    }
    if (status.kind === 'draw') {
      settle(0)
      return
    }
    const controller = new AbortController()
    getEngine()
      .analyze(finalFen, { movetime: VERDICT_MS, signal: controller.signal })
      .then((result) => {
        if (!result.score) return
        const cp = scoreToCp(result.score)
        settle(Math.max(-EVAL_CAP_CP, Math.min(EVAL_CAP_CP, cp)))
      })
      .catch(() => {
        // No verdict without the engine.
      })
    return () => controller.abort()
  }, [afterCp, spar])

  const inspected =
    (review.kind === 'done' && selected !== null
      ? review.moves.find((m) => m.index === selected)
      : undefined) ?? (peek && peek === coached ? peek : undefined)

  const fen = sparFen(spar)
  // The board shows the game, or the position of a reviewed move.
  const boardFen = inspected?.fenBefore ?? fen
  const { phase } = spar
  const chess = useMemo(() => new Chess(boardFen), [boardFen])
  const status = useMemo(() => gameStatus(chess), [chess])
  const dests = useMemo(
    () => (phase === 'user' && !pendingPromotion && !inspected ? legalDests(chess) : NO_MOVES),
    [chess, phase, pendingPromotion, inspected]
  )
  const lastUci = spar.moves.at(-1)?.uci
  const lastMove = useMemo(() => {
    if (inspected) return undefined
    if (lastUci) return [lastUci.slice(0, 2), lastUci.slice(2, 4)] as [string, string]
    const book = new Chess()
    for (const san of bookSans) book.move(san)
    const last = book.history({ verbose: true }).at(-1)
    return last ? ([last.from, last.to] as [string, string]) : undefined
  }, [lastUci, bookSans, inspected])
  const sans = useMemo(() => [...bookSans, ...spar.moves.map((m) => m.san)], [bookSans, spar.moves])
  const arrows = useMemo((): BoardArrow[] => {
    const arrow = (uci: string, brush: BoardArrow['brush']): BoardArrow => ({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      brush
    })
    if (inspected) {
      return [
        arrow(inspected.uci, 'played'),
        ...(inspected.bestUci ? [arrow(inspected.bestUci, 'hint')] : [])
      ]
    }
    return best && best !== 'searching' && best.fen === fen ? [arrow(best.uci, 'hint')] : []
  }, [best, fen, inspected])
  const marks = useMemo(() => {
    const byPly: (Classification | null)[] = []
    if (review.kind === 'done') for (const m of review.moves) byPly[m.ply] = m.kind
    return byPly
  }, [review])

  // Escape puts the board back to the final position.
  useEffect(() => {
    if (!inspected) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setSelected(null)
        setPeek(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inspected])

  // The bot plays at the chosen strength, never faster than a short pause.
  useEffect(() => {
    if (phase !== 'bot') return
    const controller = new AbortController()
    const minDelay = new Promise((r) => setTimeout(r, BOT_MIN_DELAY_MS))
    const playing = spar
    getEngine()
      .analyze(fen, { movetime: BOT_MOVETIME_MS, elo: botElo, signal: controller.signal })
      .then(async (result) => {
        await minDelay
        if (controller.signal.aborted) return
        setSpar((s) => {
          if (s !== playing) return s
          if (!result.bestmove) return endSpar(s, 'engine')
          try {
            return playSparBotMove(s, result.bestmove)
          } catch {
            return endSpar(s, 'engine')
          }
        })
      })
      .catch((err) => {
        if (err instanceof AbortedError || controller.signal.aborted) return
        setSpar((s) => (s === playing ? endSpar(s, 'engine') : s))
      })
    return () => controller.abort()
  }, [phase, fen, botElo, spar])

  // A best-move search belongs to its position; moving on cancels it.
  useEffect(() => {
    if (best !== 'searching') return
    const controller = new AbortController()
    const searchedFen = fen
    getEngine()
      .analyze(searchedFen, { movetime: BEST_MOVE_MS, signal: controller.signal })
      .then((result) =>
        setBest(result.bestmove ? { fen: searchedFen, uci: result.bestmove } : null)
      )
      .catch(() => {
        if (!controller.signal.aborted) setBest(null)
      })
    return () => controller.abort()
  }, [best, fen])

  const submit = useCallback(
    (move: { from: string; to: string; promotion?: PromotionPiece }) => {
      const next = playSparUserMove(spar, move)
      setSpar(next)
      setBest(null)
      setPeek(null)
      if (next === spar) setSyncKey((n) => n + 1)
    },
    [spar]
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

  const showPlayOn = spar.end?.kind === 'limit' && dismissed !== spar
  const closePlayOn = useCallback(() => setDismissed(spar), [spar])

  // ←/→ step through the game; a reviewed move on the board takes precedence.
  const browse = useMoveBrowser(sans, !pendingPromotion && !showPlayOn)
  const browsing = !inspected && browse.ply !== null

  // Takes back the last move pair; after the end it reopens the game.
  const undo = useCallback(() => {
    setPendingPromotion(null)
    setPeek(null)
    setBest(null)
    setSelected(null)
    setSpar(undoSpar)
  }, [])
  useUndoKey(undo, !pendingPromotion && !showPlayOn)
  const undoButton = (
    <button onClick={undo} disabled={!canUndoSpar(spar)} title="Ctrl+Z">
      Undo move
    </button>
  )

  const again = (): void => {
    setPendingPromotion(null)
    setPeek(null)
    setBest(null)
    setSelected(null)
    setGameKey((k) => k + 1)
    setSpar(startSpar(bookSans, userColor, userMoves))
  }

  // The live eval waits while the engine plays or looks for the best move.
  const evalPanel = useEvalPanel(
    boardFen,
    status,
    userColor,
    false,
    phase === 'bot' || best === 'searching' || review.kind === 'running' || checking
  )
  const opponent: Color = userColor === 'white' ? 'black' : 'white'

  const statusLine =
    phase === 'over'
      ? 'Spar over'
      : phase === 'user'
        ? `Your move as ${sideName(userColor)}`
        : `${sideName(opponent)} is thinking`

  return (
    <TrainerLayout
      evalBar={evalPanel.bar}
      board={
        <>
          <Board
            fen={browsing ? browse.fen! : boardFen}
            orientation={userColor}
            turnColor={turnColor(chess)}
            dests={browsing ? NO_MOVES : dests}
            lastMove={browsing ? browse.lastMove : lastMove}
            check={browsing ? browse.check : chess.inCheck()}
            syncKey={syncKey}
            arrows={browsing ? NO_ARROWS : arrows}
            onMove={onMove}
          />
          {showPlayOn && (
            <PlayOnPopup
              moves={userMoves}
              onPlayOn={() => {
                setSelected(null)
                setSpar(playOn)
              }}
              onClose={closePlayOn}
            />
          )}
          {pendingPromotion && (
            <PromotionPicker
              color={userColor}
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
            <h1 className="panel__title">{title}</h1>
            <p className="panel__lede">
              {coaching ? (
                <>
                  <span className="feedback__san">{coaching.replySan}</span>
                  {coaching.name && ` (${coaching.name})`} is outside your book. Punish it against a{' '}
                  {botElo} bot.
                </>
              ) : (
                `Sparring past the book against a ${botElo} bot.`
              )}
            </p>
          </header>

          <p className={phase === 'over' ? 'panel__status panel__status--final' : 'panel__status'}>
            {statusLine}
          </p>

          <p className="feedback" aria-live="polite">
            {spar.end ? (
              endText(spar.end, userColor)
            ) : (
              <span className="spar__left">
                {Number.isFinite(spar.movesLeft)
                  ? `${spar.movesLeft} ${spar.movesLeft === 1 ? 'move' : 'moves'} left`
                  : 'Playing to the end'}
              </span>
            )}
          </p>

          {coaching?.note && (best !== null || phase === 'over') && (
            <p className="trap-note">
              <span className="trap-note__label">How to punish it.</span> {coaching.note}
            </p>
          )}

          {coaching && afterCp !== undefined && verdictShown && (
            <p className={`verdict verdict--${verdictShown.kind}`} role="status">
              <span className="verdict__headline">
                {verdictShown.kind === 'kept' ? 'You kept the edge' : 'The advantage slipped'} (
                {formatPawns(verdictShown.finalCp)}).
              </span>{' '}
              It was {formatPawns(afterCp)} right after{' '}
              <span className="feedback__san">{coaching.replySan}</span>.
            </p>
          )}

          {coached?.kind && coached.bestSan && (
            <Coach
              move={coached}
              kind={coached.kind}
              shown={inspected === coached}
              onShow={() => {
                setSelected(null)
                setPeek(inspected === coached ? null : coached)
              }}
            />
          )}

          <ReviewPanel
            review={review}
            selected={selected}
            onSelect={(index) => {
              setPeek(null)
              setSelected(index)
            }}
          />

          {evalPanel.readout}

          <MoveList
            sans={sans}
            notes={bookNotes}
            marks={marks}
            viewing={inspected ? null : browse.ply}
            onSelect={(ply) => {
              setSelected(null)
              browse.go(ply)
            }}
          />

          <div className="panel__controls">
            {phase === 'over' ? (
              <>
                {spar.end?.kind === 'limit' && (
                  <button
                    onClick={() => {
                      setSelected(null)
                      setSpar(playOn)
                    }}
                  >
                    Play to the end
                  </button>
                )}
                {undoButton}
                <button onClick={again}>Spar again</button>
                <button onClick={onExit}>Back to drill</button>
              </>
            ) : (
              <>
                {undoButton}
                <button
                  onClick={() => setBest('searching')}
                  disabled={phase !== 'user' || best === 'searching'}
                >
                  {best === 'searching'
                    ? 'Thinking…'
                    : coaching
                      ? 'Show me how to punish it'
                      : 'Show best move'}
                </button>
                <button onClick={() => setSpar((s) => endSpar(s, 'ended'))}>End spar</button>
              </>
            )}
          </div>
        </>
      }
    />
  )
}

/** "Show my best move" in a spar: the last move cost something, and here's the better one. */
function Coach({
  move,
  kind,
  shown,
  onShow
}: {
  move: ReviewedMove
  kind: Classification
  shown: boolean
  onShow(): void
}): React.JSX.Element {
  const pawns = (move.lossCp / 100).toFixed(2)
  return (
    <p className="coach" aria-live="polite">
      <span className="feedback__san">
        {move.san}
        {MARK_GLYPH[kind]}
      </span>{' '}
      lost {pawns} {pawns === '1.00' ? 'pawn' : 'pawns'}. Better was{' '}
      <span className="feedback__san">{move.bestSan}</span>.{' '}
      <button className="coach__show" aria-pressed={shown} onClick={onShow}>
        {shown ? 'Back to the game' : 'Show me'}
      </button>
    </p>
  )
}

/** How the spar ended, in words. */
function endText(end: SparEnd, userColor: Color): string {
  switch (end.kind) {
    case 'limit':
      return 'That’s all your moves for this spar.'
    case 'checkmate':
      return end.winner === userColor ? 'Checkmate. You won.' : 'Checkmate. The bot won.'
    case 'draw':
      return `Drawn by ${end.reason}.`
    case 'ended':
      return 'You ended the spar.'
    case 'engine':
      return 'The engine stopped, so the spar ended. Restart it from the engine line below.'
  }
}

/** Over the board when the spar's moves run out: play on, or see the review. */
function PlayOnPopup({
  moves,
  onPlayOn,
  onClose
}: {
  moves: number
  onPlayOn(): void
  onClose(): void
}): React.JSX.Element {
  const playRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    playRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="board-dialog" onClick={onClose}>
      <div
        className="board-dialog__card"
        role="dialog"
        aria-labelledby="play-on-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="play-on-title" className="board-dialog__title">
          That was your {moves} {moves === 1 ? 'move' : 'moves'}
        </h2>
        <p className="board-dialog__text">
          Play on until checkmate or a draw, or see how your moves held up.
        </p>
        <div className="board-dialog__actions">
          <button ref={playRef} className="board-dialog__primary" onClick={onPlayOn}>
            Play to the end
          </button>
          <button onClick={onClose}>See the review</button>
        </div>
      </div>
    </div>
  )
}
