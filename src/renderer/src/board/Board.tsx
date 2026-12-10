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
  /** Arrows drawn by the app (hints), as from/to squares. */
  arrows?: readonly { from: string; to: string }[]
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
    // A brass arrow for hints, added beside chessground's built-in brushes.
    api.state.drawable.brushes.hint = {
      key: 'hint',
      color: '#c8a35a',
      opacity: 0.85,
      lineWidth: 11
    }
    apiRef.current = api
    return () => {
      api.destroy()
      apiRef.current = null
    }
  }, [])

  const { fen, orientation, turnColor, dests, lastMove, check, syncKey, arrows } = props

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
    apiRef.current?.setAutoShapes(
      (arrows ?? []).map((a) => ({ orig: a.from as Key, dest: a.to as Key, brush: 'hint' }))
    )
  }, [arrows])

  // chessground clears its dests after every user move, so they are sent again on a
  // resync too: a rejected drill move leaves the position (and `dests`) unchanged.
  useEffect(() => {
    apiRef.current?.set({
      movable: { color: dests.size > 0 ? turnColor : undefined, dests: dests as Dests }
    })
  }, [dests, turnColor, syncKey])

  return <div ref={elRef} className="board" />
}
