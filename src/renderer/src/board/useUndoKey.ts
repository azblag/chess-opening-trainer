import { useEffect } from 'react'
import { typingTarget } from './useMoveBrowser'

/** Ctrl+Z (⌘Z on a Mac) calls `undo`, except while typing. Off while `enabled` is false. */
export function useUndoKey(undo: () => void, enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return
      if (e.key.toLowerCase() !== 'z' || typingTarget(e.target)) return
      e.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, enabled])
}
