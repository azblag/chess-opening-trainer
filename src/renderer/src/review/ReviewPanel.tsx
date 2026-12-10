import { MARK_GLYPH, reviewSummary, type ReviewedMove } from '../../../core/review/reviewClassifier'
import { moveLabel } from '../../../core/repertoire/RepertoireTree'
import type { ReviewState } from './useGameReview'

const KIND_NAME = { inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' } as const

/** A loss in pawns, as the eval drop: "−1.35". */
const drop = (lossCp: number): string => `−${(lossCp / 100).toFixed(2)}`

/** The post-game review: progress while it runs, then the flagged moves to click through. */
export function ReviewPanel({
  review,
  selected,
  onSelect
}: {
  review: ReviewState
  /** Index (into the review's moves) of the move shown on the board, if any. */
  selected: number | null
  onSelect(index: number | null): void
}): React.JSX.Element | null {
  if (review.kind === 'idle') return null

  let body: React.ReactNode
  if (review.kind === 'off') {
    body = <p className="review__note">The engine isn’t running, so there’s no review.</p>
  } else if (review.kind === 'failed') {
    body = <p className="review__note">The review stopped because the engine did.</p>
  } else if (review.kind === 'running') {
    const share = review.total ? review.done / review.total : 0
    body = (
      <>
        <p className="review__note" aria-live="polite">
          Reviewing your moves…
          {review.total > 0 && (
            <span className="review__count">
              {' '}
              {review.done} of {review.total} positions
            </span>
          )}
        </p>
        <div
          className="review__progress"
          role="progressbar"
          aria-label="Review progress"
          aria-valuemin={0}
          aria-valuemax={review.total}
          aria-valuenow={review.done}
        >
          <div className="review__progress-fill" style={{ width: `${share * 100}%` }} />
        </div>
      </>
    )
  } else {
    const flagged = review.moves.filter((m) => m.kind)
    const summary = reviewSummary(review.moves)
    body = (
      <>
        <p className="review__note">
          {summary
            ? `${summary}. Click one to see the better move.`
            : review.moves.length
              ? 'No inaccuracies, mistakes or blunders. A clean game.'
              : 'You made no moves to review.'}
        </p>
        {selected !== null && (
          <p className="review__key">
            <span className="review__key-played">Red</span> is your move,{' '}
            <span className="review__key-best">brass</span> the better one. Esc goes back.
          </p>
        )}
        {flagged.length > 0 && (
          <ol className="review__list">
            {flagged.map((m) => (
              <li key={m.index}>
                <ReviewRow
                  move={m}
                  active={selected === m.index}
                  onClick={() => onSelect(selected === m.index ? null : m.index)}
                />
              </li>
            ))}
          </ol>
        )}
      </>
    )
  }

  return (
    <section className="review" aria-label="Review">
      <h2 className="review__title">Review</h2>
      {body}
    </section>
  )
}

function ReviewRow({
  move,
  active,
  onClick
}: {
  move: ReviewedMove
  active: boolean
  onClick(): void
}): React.JSX.Element {
  const kind = move.kind!
  return (
    <button
      className={`review__row review__row--${kind}${active ? ' review__row--active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="review__move">
        {moveLabel(move.ply + 1, move.san)}
        <span className="review__glyph">{MARK_GLYPH[kind]}</span>
      </span>
      <span className="review__kind">{KIND_NAME[kind]}</span>
      <span className="review__drop">{drop(move.lossCp)}</span>
      {move.bestSan && (
        <span className="review__best">
          Better was <span className="review__san">{move.bestSan}</span>
        </span>
      )}
    </button>
  )
}
