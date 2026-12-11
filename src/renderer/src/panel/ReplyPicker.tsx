import { useEffect, useState } from 'react'
import {
  engineReplies,
  MAX_ENGINE_REPLIES,
  type EngineReplies,
  type EngineReply
} from '../../../core/coach/replies'
import { formatPawns } from '../../../core/coach/verdict'
import type { Color } from '../../../core/game'
import type { RepertoireNode } from '../../../core/repertoire/RepertoireTree'
import { getEngine } from '../engine/engine'
import { useEngineState } from '../engine/useEngine'

/** The multi-line search for the engine's replies. */
const REPLIES_MS = 300

/** What the user picked: a book reply, or an engine one (with the eval it starts from). */
export type ReplyPick =
  { kind: 'book'; san: string } | { kind: 'engine'; reply: EngineReply; bestCp: number }

type EngineSearch =
  { kind: 'searching' } | { kind: 'done'; result: EngineReplies | null } | { kind: 'off' }

/**
 * "You choose": the bot waits while the user picks its reply, from the book or from the
 * engine's best moves outside it. A reply outside the book leads into a coached spar.
 */
export function ReplyPicker({
  node,
  userColor,
  urgentSan,
  onPick,
  onLetBotChoose
}: {
  /** The position, with the bot to move. */
  node: RepertoireNode
  userColor: Color
  /** The scheduler's pick, marked in the list. */
  urgentSan: string
  onPick(pick: ReplyPick): void
  onLetBotChoose(): void
}): React.JSX.Element {
  const engineDown = useEngineState() === 'down'
  const [search, setSearch] = useState<{ of: RepertoireNode; state: EngineSearch } | null>(null)
  const engine: EngineSearch = engineDown
    ? { kind: 'off' }
    : search?.of === node
      ? search.state
      : { kind: 'searching' }

  useEffect(() => {
    if (engineDown) return
    const controller = new AbortController()
    const bookUcis = node.children.map((n) => n.uci!)
    getEngine()
      .analyze(node.fen, {
        movetime: REPLIES_MS,
        // Enough lines to have three left after the book's are set aside.
        multiPv: bookUcis.length + MAX_ENGINE_REPLIES,
        signal: controller.signal
      })
      .then((analysis) =>
        setSearch({
          of: node,
          state: {
            kind: 'done',
            result: engineReplies(node.fen, analysis.lines ?? [], bookUcis, userColor)
          }
        })
      )
      .catch(() => {
        if (!controller.signal.aborted) setSearch({ of: node, state: { kind: 'off' } })
      })
    return () => controller.abort()
  }, [node, userColor, engineDown])

  return (
    <section className="replies" aria-label="Choose the reply">
      <h2 className="replies__title">Choose the reply</h2>

      <h3 className="replies__group">From your book</h3>
      <ul className="replies__list">
        {node.children.map((child) => (
          <li key={child.san}>
            <button
              className="replies__move"
              onClick={() => onPick({ kind: 'book', san: child.san! })}
            >
              <span className="replies__san">{child.san}</span>
              {child.san === urgentSan && node.children.length > 1 && (
                <span className="replies__tag">due first</span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <h3 className="replies__group">Outside your book</h3>
      {engine.kind === 'searching' && <p className="replies__note">The engine is looking…</p>}
      {engine.kind === 'off' && (
        <p className="replies__note">The engine isn’t running, so only book replies are here.</p>
      )}
      {engine.kind === 'done' &&
        (engine.result && engine.result.replies.length > 0 ? (
          <ul className="replies__list">
            {engine.result.replies.map((reply) => (
              <li key={reply.uci}>
                <button
                  className="replies__move"
                  onClick={() => onPick({ kind: 'engine', reply, bestCp: engine.result!.bestCp })}
                >
                  <span className="replies__san">{reply.san}</span>
                  <span className="replies__eval" title="The eval for you after this reply">
                    {formatPawns(reply.evalCp)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="replies__note">Nothing sound outside your book here.</p>
        ))}

      <button className="replies__auto" onClick={onLetBotChoose}>
        Let the bot choose
      </button>
    </section>
  )
}
