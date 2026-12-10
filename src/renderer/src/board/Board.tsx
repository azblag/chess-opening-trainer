import { useEffect, useLayoutEffect, useRef } from 'react'
import { Chessground } from 'chessground'
import type { Api } from 'chessground/api'
import type { Dests, Key } from 'chessground/types'
import type { Color } from '../../../core/game'

import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'
import './board-theme.css'

export interface BoardProps {
  fen: string
  orientation: Color
  turnColor: Color
  /** Legal destinations for the side to move. Empty when the game is over. */
  dests: Map<string, string[]>
  lastMove?: [string, string]
  check: boolean
  /** Change this to redraw the position from `fen`, e.g. after a cancelled promotion. */
  syncKey?: number
  onMove(from: string, to: string): void
}

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Thin React wrapper over chessground, which owns its own DOM. */
export function Board(props: BoardProps): React.JSX.Element {
  const elRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<Api | null>(null)
  // Latest onMove without re-creating the board when the callback identity changes.
  const onMoveRef = useRef(props.onMove)
  useLayoutEffect(() => {
    onMoveRef.current = props.onMove
  })

  useEffect(() => {
    if (!elRef.current) return
    const api = Chessground(elRef.current, {
      coordinates: true,
      animation: { enabled: !prefersReducedMotion(), duration: 180 },
      highlight: { lastMove: true, check: true },
      movable: {
        free: false,
        showDests: true,
        events: { after: (from, to) => onMoveRef.current(from, to) }
      },
      premovable: { enabled: false },
      draggable: { showGhost: true }
    })
    apiRef.current = api
    return () => {
      api.destroy()
      apiRef.current = null
    }
  }, [])

  const { fen, orientation, turnColor, dests, lastMove, check, syncKey } = props

  // The position. Kept apart from `movable` so that disabling moves (while the promotion
  // picker is open) doesn't snap a just-dragged pawn back to its square.
  useEffect(() => {
    apiRef.current?.set({
      fen,
      turnColor,
      check: check ? turnColor : false,
      lastMove: lastMove as Key[] | undefined
    })
  }, [fen, turnColor, lastMove, check, syncKey])

  useEffect(() => {
    apiRef.current?.set({ orientation })
  }, [orientation])

  useEffect(() => {
    apiRef.current?.set({
      movable: { color: dests.size > 0 ? turnColor : undefined, dests: dests as Dests }
    })
  }, [dests, turnColor])

  return <div ref={elRef} className="board" />
}
