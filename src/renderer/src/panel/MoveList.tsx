import { useEffect, useRef } from 'react'
import { toMoveRows, type MoveCell } from '../../../core/game'
import { MARK_GLYPH, type Classification } from '../../../core/review/reviewClassifier'
import { moveLabel } from '../../../core/repertoire/RepertoireTree'

interface Props {
  sans: string[]
  /** A note per move (by ply), shown under its row like an opening book's commentary. */
  notes?: readonly (string | null | undefined)[]
  /** A review's verdict per move (by ply), set as ?!, ? or ?? after the move. */
  marks?: readonly (Classification | null | undefined)[]
  /** Plies shown on the board when browsing back, or null/undefined for the live position. */
  viewing?: number | null
  /** Called with a ply count when a move is clicked, to show the position after it. */
  onSelect?(ply: number): void
}

/** The game score, set like a printed opening book: move number, White, Black, notes. */
export function MoveList({
  sans,
  notes = [],
  marks = [],
  viewing,
  onSelect
}: Props): React.JSX.Element {
  const endRef = useRef<HTMLDivElement>(null)
  // The move the board shows: the last one, or the one browsed back to.
  const latest = viewing === null || viewing === undefined ? sans.length - 1 : viewing - 1
  const browsing = viewing !== null && viewing !== undefined
  // The newest note stands out; older ones step back.
  const latestNote = notes.findLastIndex((n, ply) => ply <= latest && !!n)

  const listRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [sans.length])
  // Keep the browsed move in view.
  useEffect(() => {
    if (browsing)
      listRef.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [browsing, latest])

  if (sans.length === 0) {
    return <p className="moves moves--empty">Make a move on the board to start the game.</p>
  }

  const note = (cell: MoveCell | undefined): React.JSX.Element | null => {
    const text = cell && notes[cell.ply]
    if (!cell || !text) return null
    return (
      <p
        key={`note-${cell.ply}`}
        className={cell.ply === latestNote ? 'moves__note moves__note--latest' : 'moves__note'}
      >
        <span className="moves__note-move">{moveLabel(cell.ply + 1, cell.san)}</span> {text}
      </p>
    )
  }

  return (
    <div className="moves" aria-label="Moves">
      <ol className="moves__list" ref={listRef}>
        {toMoveRows(sans).map((row) => (
          <li key={row.number} className="moves__row">
            <span className="moves__number">{row.number}.</span>
            {[row.white, row.black].map((cell, i) => {
              const content = (
                <>
                  {cell?.san ?? ''}
                  {cell && marks[cell.ply] && (
                    <span className={`moves__mark moves__mark--${marks[cell.ply]}`}>
                      {MARK_GLYPH[marks[cell.ply]!]}
                    </span>
                  )}
                </>
              )
              const className =
                cell?.ply === latest ? 'moves__san moves__san--latest' : 'moves__san'
              const current = cell?.ply === latest ? 'step' : undefined
              return cell && onSelect ? (
                <button
                  key={i}
                  className={className}
                  aria-current={current}
                  onClick={() => onSelect(cell.ply + 1)}
                >
                  {content}
                </button>
              ) : (
                <span key={i} className={className} aria-current={current}>
                  {content}
                </span>
              )
            })}
            {note(row.white)}
            {note(row.black)}
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      {browsing && (
        <p className="moves__browse" role="status">
          {viewing === 0 ? 'Showing the start position.' : 'Showing an earlier position.'} Press →
          or End to return.
        </p>
      )}
    </div>
  )
}
