import { useCallback, useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'

export interface MoveBrowser {
  /** Plies shown (0 = the start position), or null for the live position. */
  ply: number | null
  /** The shown position, when browsing. */
  fen?: string
  lastMove?: [string, string]
  check: boolean
  /** Shows the position after `ply` plies; the last one (or null) is the live position. */
  go(ply: number | null): void
}

/** Keys aren't taken from these: they use the arrows themselves. */
export function typingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}

/**
 * Steps back and forth through a game's moves with ←/→ (Home/End for the ends), without
 * changing the game. A new move returns to the live position. Off while `enabled` is false
 * (a dialog is open).
 */
export function useMoveBrowser(sans: readonly string[], enabled = true): MoveBrowser {
  const positions = useMemo(() => {
    const chess = new Chess()
    const list: { fen: string; lastMove?: [string, string]; check: boolean }[] = [
      { fen: chess.fen(), check: false }
    ]
    for (const san of sans) {
      const move = chess.move(san)
      list.push({ fen: chess.fen(), lastMove: [move.from, move.to], check: chess.inCheck() })
    }
    return list
  }, [sans])
  const live = sans.length

  // Tagged with the game length it was set for, so a new move drops it.
  const [view, setView] = useState<{ live: number; ply: number } | null>(null)
  const ply = view && view.live === live && view.ply < live ? view.ply : null

  const go = useCallback(
    (next: number | null) => {
      if (next === null || next >= live) setView(null)
      else setView({ live, ply: Math.max(0, next) })
    },
    [live]
  )

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.altKey || e.ctrlKey || e.metaKey || typingTarget(e.target)) return
      const shown = ply ?? live
      let next: number | null | undefined
      if (e.key === 'ArrowLeft') next = shown - 1
      else if (e.key === 'ArrowRight') next = shown + 1
      else if (e.key === 'Home') next = 0
      else if (e.key === 'End') next = null
      if (next === undefined) return
      e.preventDefault()
      go(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, ply, live, go])

  if (ply === null) return { ply: null, check: false, go }
  const shown = positions[ply]
  return { ply, fen: shown.fen, lastMove: shown.lastMove, check: shown.check, go }
}
