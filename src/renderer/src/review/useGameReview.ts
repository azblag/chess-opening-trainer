import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_REVIEW,
  reviewGame,
  type ReviewedMove
} from '../../../core/review/reviewClassifier'
import { sparPgn, type SparState } from '../../../core/spar/spar'
import { getEngine } from '../engine/engine'
import { useEngineState } from '../engine/useEngine'

export type ReviewState =
  /** The game is still going. */
  | { kind: 'idle' }
  | { kind: 'running'; done: number; total: number }
  | { kind: 'done'; moves: ReviewedMove[] }
  /** No engine, so no review. */
  | { kind: 'off' }
  /** The engine failed partway. */
  | { kind: 'failed' }

/**
 * When a spar ends: saves the game, then reviews the user's moves in the background
 * and saves the review with it. Playing on cancels the review; the next end saves the
 * same game again (`gameKey` changes for a new game).
 */
export function useGameReview(spar: SparState, botElo: number, gameKey: number): ReviewState {
  const engineDown = useEngineState() === 'down'
  // The review of a particular finished state; anything else is stale.
  const [result, setResult] = useState<{ of: SparState; state: ReviewState } | null>(null)
  const gameId = useRef<{ key: number; id: Promise<number | null> } | null>(null)

  const over = spar.phase === 'over'
  const reviewable = over && !engineDown && spar.end?.kind !== 'engine'

  // Save (or update) the game as soon as it ends, so it's kept even without a review.
  useEffect(() => {
    if (!over || spar.moves.length === 0) return
    const previous = gameId.current?.key === gameKey ? gameId.current.id : Promise.resolve(null)
    const pgn = sparPgn(spar, botElo, new Date())
    gameId.current = {
      key: gameKey,
      id: previous.then((id) =>
        window.api.saveGame({ ...(id === null ? {} : { id }), pgn, botElo }).catch(() => id)
      )
    }
  }, [over, spar, botElo, gameKey])

  // Review in the background, then store the review with the saved game.
  useEffect(() => {
    if (!reviewable) return
    const controller = new AbortController()
    const of = spar
    const saved = gameId.current?.id ?? Promise.resolve(null)
    reviewGame(
      {
        startFen: spar.startFen,
        firstPly: spar.bookSans.length,
        userColor: spar.userColor,
        moves: spar.moves
      },
      getEngine(),
      {
        ...DEFAULT_REVIEW,
        signal: controller.signal,
        onProgress: (done, total) => {
          if (!controller.signal.aborted) setResult({ of, state: { kind: 'running', done, total } })
        }
      }
    )
      .then(async (moves) => {
        if (controller.signal.aborted) return
        setResult({ of, state: { kind: 'done', moves } })
        const id = await saved
        // Not being able to store it doesn't undo the review on screen.
        if (id !== null) await window.api.setGameReview(id, moves).catch(() => {})
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ of, state: { kind: 'failed' } })
      })
    return () => controller.abort()
  }, [reviewable, spar])

  if (!over) return { kind: 'idle' }
  if (result?.of === spar) return result.state
  if (!spar.moves.some((m) => m.by === 'user')) return { kind: 'done', moves: [] }
  return reviewable ? { kind: 'running', done: 0, total: 0 } : { kind: 'off' }
}
