import { useEffect, useRef } from 'react'
import { toMoveRows } from '../../../core/game'

interface Props {
  sans: string[]
}

/** The game score, set like a printed opening book: move number, White, Black. */
export function MoveList({ sans }: Props): React.JSX.Element {
  const endRef = useRef<HTMLDivElement>(null)
  const latest = sans.length - 1

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [sans.length])

  if (sans.length === 0) {
    return <p className="moves moves--empty">Make a move on the board to start the game.</p>
  }

  return (
    <div className="moves" aria-label="Moves">
      <ol className="moves__list">
        {toMoveRows(sans).map((row) => (
          <li key={row.number} className="moves__row">
            <span className="moves__number">{row.number}.</span>
            {[row.white, row.black].map((cell, i) => (
              <span
                key={i}
                className={cell?.ply === latest ? 'moves__san moves__san--latest' : 'moves__san'}
                aria-current={cell?.ply === latest ? 'step' : undefined}
              >
                {cell?.san ?? ''}
              </span>
            ))}
          </li>
        ))}
      </ol>
      <div ref={endRef} />
    </div>
  )
}
