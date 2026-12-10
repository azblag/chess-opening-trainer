import { useEffect, useRef } from 'react'
import type { Color } from '../../../core/game'
import { pieceImage, type PieceRole } from './pieceImages'
import type { PromotionPiece } from './useChessGame'

const CHOICES: { piece: PromotionPiece; role: PieceRole; name: string }[] = [
  { piece: 'q', role: 'queen', name: 'Queen' },
  { piece: 'r', role: 'rook', name: 'Rook' },
  { piece: 'b', role: 'bishop', name: 'Bishop' },
  { piece: 'n', role: 'knight', name: 'Knight' }
]

interface Props {
  color: Color
  onChoose(piece: PromotionPiece): void
  onCancel(): void
}

/** Shown over the board when a pawn reaches the last rank. */
export function PromotionPicker({ color, onChoose, onCancel }: Props): React.JSX.Element {
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="promotion" role="dialog" aria-label="Promote pawn to" onClick={onCancel}>
      <div className="promotion__choices" onClick={(e) => e.stopPropagation()}>
        {CHOICES.map(({ piece, role, name }, i) => (
          <button
            key={piece}
            ref={i === 0 ? firstRef : undefined}
            className="promotion__choice"
            onClick={() => onChoose(piece)}
            title={name}
          >
            <img src={pieceImage(role, color)} alt={name} draggable={false} />
          </button>
        ))}
      </div>
    </div>
  )
}
