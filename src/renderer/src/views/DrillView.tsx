import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import {
  canUndo,
  drillMoves,
  playBotMove,
  playUserMove,
  resolveJudgement,
  showHint,
  startDrill,
  undoMove,
  type DrillState
} from '../../../core/drill/drill'
import { gameStatus, isPromotionMove, legalDests, turnColor } from '../../../core/game'
import { DEFAULT_JUDGE, judgeMove } from '../../../core/judge/moveJudge'
import { trapsAt } from '../../../core/openings/traps'
import type { RepertoireNode } from '../../../core/repertoire/RepertoireTree'
import { chooseUrgentReply } from '../../../core/scheduler/chooseReply'
import type { StoredLine } from '../../../shared/ipc'
import { DEFAULT_SETTINGS, SETTING_RANGES, type Settings } from '../../../shared/settings'
import { Board, type BoardArrow } from '../board/Board'
import { PromotionPicker } from '../board/PromotionPicker'
import type { PromotionPiece } from '../board/useChessGame'
import { getEngine } from '../engine/engine'
import { useEngineState } from '../engine/useEngine'
import { useEvalPanel } from '../engine/useEvalPanel'
import { useMoveBrowser } from '../board/useMoveBrowser'
import { useUndoKey } from '../board/useUndoKey'
import { MoveList } from '../panel/MoveList'
import { ReplyPicker, type ReplyPick } from '../panel/ReplyPicker'
import type { LoadedRepertoire } from '../repertoire/useRepertoire'
import { SparView, type CoachStart } from './SparView'
import { TrainerLayout } from './TrainerLayout'

/** Long enough to see the user's move land before the bot answers. */
const BOT_REPLY_MS = 550
/** The search for the engine's own choice after a wrong move ("Show my best move"). */
const BEST_MOVE_MS = 300

const NO_MOVES = new Map<string, string[]>()
const NO_ARROWS: BoardArrow[] = []

const arrowOf = (uci: string, brush: BoardArrow['brush']): BoardArrow => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  brush
})

const sideName = (c: 'white' | 'black'): string => (c === 'white' ? 'White' : 'Black')

/** Play your side of an opening; the bot answers from the book. */
export function DrillView({
  repertoire,
  modeSwitch
}: {
  repertoire: LoadedRepertoire
  modeSwitch: React.ReactNode
}): React.JSX.Element {
  const { tree, summary: opening, nodeIds } = repertoire

  // Each leaf's line and schedule, updated as drills finish.
  const [lines, setLines] = useState<Map<RepertoireNode, StoredLine>>(() => {
    const byId = new Map(repertoire.lines.map((l) => [l.leafNodeId, l]))
    const map = new Map<RepertoireNode, StoredLine>()
    for (const [node, id] of nodeIds) {
      const line = byId.get(id)
      if (line && node.children.length === 0) map.set(node, line)
    }
    return map
  })
  const [saved, setSaved] = useState<SaveState>({ kind: 'idle' })
  // A run is scored once, when it first reaches the end: undo then finishing again
  // doesn't record a second attempt.
  const scored = useRef(false)
  const [drill, setDrill] = useState<DrillState>(() => startDrill(tree))
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(
    null
  )
  // Bumped to put a rejected move back: the position itself hasn't changed.
  const [syncKey, setSyncKey] = useState(0)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const thresholdPawns = settings.offBookThresholdPawns
  // Set while sparring: past the end of the line, or (coached) after a reply outside it.
  const [sparring, setSparring] = useState<{ sans: string[]; coach?: CoachStart } | null>(null)
  const choosing = settings.chooseReplies

  useEffect(() => {
    window.api
      .getSettings()
      .then(setSettings)
      .catch(() => {
        // Keep the default.
      })
  }, [])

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
  const notes = useMemo(() => tree.path(node).map((n) => n.annotation), [tree, node])
  // "Show my best move": after a wrong move, the book move(s) and the engine's choice.
  const revealing = settings.showBestMove && drill.feedback?.kind === 'wrong'
  const [engineBest, setEngineBest] = useState<{ of: DrillState; uci: string; san: string } | null>(
    null
  )
  const engineChoice = revealing && engineBest?.of === drill ? engineBest : null
  const reveal = useMemo(() => {
    if (!revealing) return null
    const book = node.children
    const differs = engineChoice && !book.some((n) => n.uci === engineChoice.uci)
    return { book, engine: differs ? engineChoice : null }
  }, [revealing, node, engineChoice])
  const arrows = useMemo((): BoardArrow[] => {
    if (drill.hint.length > 0) return drill.hint.map((n) => arrowOf(n.uci!, 'hint'))
    if (!reveal) return NO_ARROWS
    return [
      ...reveal.book.map((n) => arrowOf(n.uci!, 'hint')),
      ...(reveal.engine ? [arrowOf(reveal.engine.uci, 'engine')] : [])
    ]
  }, [drill.hint, reveal])
  const sans = useMemo(() => drillMoves(tree, drill), [tree, drill])
  // ←/→ step through the moves so far; the drill carries on from the live position.
  const browse = useMoveBrowser(sans, !pendingPromotion && !sparring)
  const picking = phase === 'bot' && choosing
  const traps = useMemo(() => (picking ? trapsAt(sans) : []), [picking, sans])
  const browsing = browse.ply !== null

  // The bot's reply: the branch with the most urgent line. With "You choose" on, the
  // user picks instead (the urgent one is marked).
  const urgentReply = useMemo(
    () => (phase === 'bot' ? chooseUrgentReply(node, (leaf) => lines.get(leaf), new Date()) : ''),
    [phase, node, lines]
  )
  const playReply = useCallback(
    (san: string) => setDrill((d) => (d.node === node ? playBotMove(tree, d, san) : d)),
    [node, tree]
  )

  // Without "You choose", the bot answers after a short pause.
  useEffect(() => {
    if (phase !== 'bot' || choosing) return
    const reply = urgentReply
    const timer = setTimeout(
      () => setDrill((d) => (d.node === node ? playBotMove(tree, d, reply) : d)),
      BOT_REPLY_MS
    )
    return () => clearTimeout(timer)
  }, [phase, node, tree, choosing, urgentReply])

  // An off-book move: let the engine judge it. With the engine down, the judge
  // answers at once with "unjudged", which counts as a plain wrong move.
  useEffect(() => {
    const feedback = drill.feedback
    if (phase !== 'judging' || feedback?.kind !== 'judging') return
    const judging = drill
    let cancelled = false
    judgeMove(judging.node, feedback.san, getEngine(), {
      ...DEFAULT_JUDGE,
      thresholdCp: Math.round(thresholdPawns * 100)
    }).then((judgement) => {
      if (!cancelled) setDrill((d) => (d === judging ? resolveJudgement(d, judgement) : d))
    })
    return () => {
      cancelled = true
    }
  }, [phase, drill, thresholdPawns])

  // The engine's own choice in the position, to show beside the book move.
  const engineDown = useEngineState() === 'down'
  const searchingBest = revealing && !engineChoice && !engineDown
  useEffect(() => {
    if (!searchingBest) return
    const controller = new AbortController()
    const searched = drill
    getEngine()
      .analyze(searched.node.fen, { movetime: BEST_MOVE_MS, signal: controller.signal })
      .then((result) => {
        const uci = result.bestmove
        if (!uci) return
        try {
          const san = new Chess(searched.node.fen).move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4]
          }).san
          setEngineBest({ of: searched, uci, san })
        } catch {
          // An illegal answer: show the book move alone.
        }
      })
      .catch(() => {
        // No engine: the book move alone.
      })
    return () => controller.abort()
  }, [searchingBest, drill])

  // When a line ends, save the result and reschedule the line.
  useEffect(() => {
    if (phase !== 'done' || scored.current) return
    scored.current = true
    const line = lines.get(drill.node)
    if (!line) return
    window.api
      .recordAttempt({ lineId: line.id, mistakes: drill.mistakes })
      .then((result) => {
        setLines((prev) => new Map(prev).set(drill.node, result.line))
        setSaved({ kind: 'saved', passed: result.passed, line: result.line })
      })
      .catch(() => setSaved({ kind: 'failed' }))
  }, [phase, drill, lines])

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

  const undo = useCallback(() => {
    setPendingPromotion(null)
    setDrill((d) => undoMove(tree, d))
  }, [tree])
  useUndoKey(undo, !pendingPromotion && !sparring)

  const restart = (): void => {
    scored.current = false
    setPendingPromotion(null)
    setSaved({ kind: 'idle' })
    setSparring(null)
    setDrill(startDrill(tree))
  }

  const saveSetting = (changes: Partial<Settings>): void => {
    setSettings((s) => ({ ...s, ...changes }))
    window.api.updateSettings(changes).catch(() => {
      // Kept for this session only.
    })
  }
  const setBotElo = (botElo: number): void => saveSetting({ botElo })

  const pick = (choice: ReplyPick): void => {
    if (choice.kind === 'book') playReply(choice.san)
    else if (choice.kind === 'trap') {
      const { reply, name, note } = choice.trap
      setSparring({ sans: [...sans, reply], coach: { replySan: reply, name, note } })
    } else {
      setSparring({
        sans: [...sans, choice.reply.san],
        coach: { replySan: choice.reply.san, afterCp: choice.reply.evalCp }
      })
    }
  }

  // The live eval pauses while a move is judged, so the judge isn't queued behind it,
  // and while sparring, where the spar has its own.
  const evalPanel = useEvalPanel(
    node.fen,
    status,
    opening.color,
    false,
    phase === 'judging' || !!sparring || searchingBest || picking
  )
  const opponent = opening.color === 'white' ? 'black' : 'white'

  if (sparring) {
    return (
      <SparView
        bookSans={sparring.sans}
        coach={sparring.coach}
        bookNotes={notes}
        userColor={opening.color}
        userMoves={settings.sparMoves}
        botElo={settings.botElo}
        showBestMove={settings.showBestMove}
        title={opening.name}
        modeSwitch={modeSwitch}
        onExit={restart}
      />
    )
  }

  const statusLine =
    phase === 'done'
      ? 'Line complete'
      : phase === 'user' || phase === 'judging'
        ? `Your move as ${sideName(opening.color)}`
        : picking
          ? `Choose ${sideName(opponent)}’s reply`
          : `${sideName(opponent)} is replying`

  return (
    <TrainerLayout
      evalBar={evalPanel.bar}
      board={
        <>
          <Board
            fen={browsing ? browse.fen! : node.fen}
            orientation={opening.color}
            turnColor={turnColor(chess)}
            dests={browsing ? NO_MOVES : dests}
            lastMove={browsing ? browse.lastMove : lastMove}
            check={browsing ? browse.check : chess.inCheck()}
            syncKey={syncKey}
            arrows={browsing ? NO_ARROWS : arrows}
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

          <Feedback
            drill={drill}
            saved={saved}
            opponent={sideName(opponent)}
            reveal={
              reveal && {
                book: reveal.book.map((n) => n.san ?? ''),
                engine: reveal.engine?.san ?? null
              }
            }
          />

          {phase === 'done' && status.kind !== 'checkmate' && status.kind !== 'draw' && (
            <SparPrompt
              moves={settings.sparMoves}
              botElo={settings.botElo}
              onEloChange={setBotElo}
              onStart={() => setSparring({ sans })}
            />
          )}

          {picking && !browsing && (
            <ReplyPicker
              node={node}
              userColor={opening.color}
              urgentSan={urgentReply}
              traps={traps}
              onPick={pick}
              onLetBotChoose={() => playReply(urgentReply)}
            />
          )}

          <label className="choose-switch">
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={choosing}
              onChange={(e) => saveSetting({ chooseReplies: e.target.checked })}
            />
            You choose {sideName(opponent)}’s replies
          </label>

          {evalPanel.readout}

          <MoveList sans={sans} notes={notes} viewing={browse.ply} onSelect={browse.go} />

          <div className="panel__controls">
            <button onClick={undo} disabled={!canUndo(tree, drill)} title="Ctrl+Z">
              Undo move
            </button>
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

type SaveState =
  { kind: 'idle' } | { kind: 'saved'; passed: boolean; line: StoredLine } | { kind: 'failed' }

/** When a just-drilled line comes back, in words. */
function nextReview(saved: SaveState): string {
  switch (saved.kind) {
    case 'saved': {
      if (!saved.passed) return 'This line comes back on your next drill.'
      const days = saved.line.intervalDays
      return `Next review in ${days} ${days === 1 ? 'day' : 'days'}.`
    }
    case 'failed':
      return 'Your result couldn’t be saved.'
    default:
      return ''
  }
}

/** "e4", or "c5 or e5", with each move set as a move. */
function MoveNames({ sans }: { sans: string[] }): React.JSX.Element {
  return (
    <>
      {sans.map((san, i) => (
        <span key={san}>
          {i > 0 && (i === sans.length - 1 ? ' or ' : ', ')}
          <span className="feedback__san">{san}</span>
        </span>
      ))}
    </>
  )
}

/** A judged loss in words: "0.85 pawns", or that it loses by force. */
function lossText(lossCp: number): string {
  if (lossCp >= 10_000) return 'walks into a forced mate'
  const pawns = (lossCp / 100).toFixed(2)
  return `costs ${pawns} ${pawns === '1.00' ? 'pawn' : 'pawns'} against your line`
}

function Feedback({
  drill,
  saved,
  opponent,
  reveal
}: {
  drill: DrillState
  saved: SaveState
  opponent: string
  /** With "Show my best move" on: the book move(s), and the engine's if it differs. */
  reveal: { book: string[]; engine: string | null } | null
}): React.JSX.Element {
  const { feedback, phase, mistakes } = drill
  let content: React.ReactNode = null
  let tone = ''

  if (phase === 'done') {
    tone = mistakes === 0 ? 'correct' : ''
    const result =
      mistakes === 0
        ? 'Every move from memory. Well played.'
        : `Finished with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.`
    content = (
      <>
        {result} <span className="feedback__next">{nextReview(saved)}</span>
      </>
    )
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
        <span className="feedback__san">{feedback.san}</span>{' '}
        {feedback.lossCp === undefined ? (
          'isn’t in your book.'
        ) : (
          <>
            {lossText(feedback.lossCp)}.
            {feedback.refutation && (
              <>
                {' '}
                {opponent} would answer <span className="feedback__san">{feedback.refutation}</span>
                .
              </>
            )}
          </>
        )}{' '}
        {reveal && (
          <>
            {reveal.book.length === 1 ? 'Your book move is ' : 'Your book moves are '}
            <MoveNames sans={reveal.book} />.{' '}
            {reveal.engine && (
              <>
                The engine prefers <span className="feedback__san">{reveal.engine}</span>.{' '}
              </>
            )}
          </>
        )}
        Try again.
      </>
    )
  } else if (feedback?.kind === 'judging') {
    content = (
      <>
        Checking <span className="feedback__san">{feedback.san}</span>…
      </>
    )
  } else if (feedback?.kind === 'playable') {
    tone = 'playable'
    content = (
      <>
        <span className="feedback__san">{feedback.san}</span> is a good move, but your line is{' '}
        <MoveNames sans={feedback.bookSans} />. Try again.
      </>
    )
  } else if (feedback?.kind === 'hint') {
    content = (
      <>
        {feedback.sans.length === 1 ? 'Your book move is ' : 'Your book moves are '}
        <MoveNames sans={feedback.sans} />.
      </>
    )
  }

  // A new key for each new message, so it eases in when it changes.
  const key = `${phase}:${feedback?.kind ?? ''}:${feedback && 'san' in feedback ? feedback.san : ''}:${mistakes}:${saved.kind}`
  return (
    <p className={`feedback${tone ? ` feedback--${tone}` : ''}`} aria-live="polite">
      {content && (
        <span key={key} className="feedback__content">
          {content}
        </span>
      )}
    </p>
  )
}

/** At the end of a line: play on against the engine, at a strength you choose. */
function SparPrompt({
  moves,
  botElo,
  onEloChange,
  onStart
}: {
  moves: number
  botElo: number
  onEloChange(elo: number): void
  onStart(): void
}): React.JSX.Element {
  const engineDown = useEngineState() === 'down'
  const range = SETTING_RANGES.botElo
  return (
    <section className="spar-prompt" aria-label="Continue sparring">
      <h2 className="spar-prompt__title">Continue sparring?</h2>
      <p className="spar-prompt__lede">
        Play on from here against the engine, as if the game were real.
      </p>
      <label className="spar-prompt__elo">
        <span>
          Bot strength <output className="spar-prompt__value">{botElo}</output>
        </span>
        <input
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={botElo}
          disabled={engineDown}
          onChange={(e) => onEloChange(Number(e.target.value))}
        />
      </label>
      {engineDown ? (
        <p className="spar-prompt__off">The engine isn’t running, so sparring is off.</p>
      ) : (
        // Focused so Enter starts the spar straight from the finished line.
        <button className="spar-prompt__start" autoFocus onClick={onStart}>
          Spar {moves} {moves === 1 ? 'move' : 'moves'}
        </button>
      )}
    </section>
  )
}
