// The end of a coached spar: did the user make the most of the opponent's reply?

export interface Verdict {
  kind: 'kept' | 'slipped'
  /** The final eval, from the user's side (centipawns). */
  finalCp: number
}

/** A final eval this far below the one right after the reply still counts as kept. */
export const KEPT_MARGIN_CP = 50

/**
 * Compares the eval right after the opponent's reply (`afterCp`, the edge it gave) with
 * the final one, both from the user's side.
 */
export function coachVerdict(afterCp: number, finalCp: number): Verdict {
  return { kind: finalCp >= afterCp - KEPT_MARGIN_CP ? 'kept' : 'slipped', finalCp }
}

/** An eval in pawns from the user's side, signed: +1.80, −0.20, 0.00. */
export function formatPawns(cp: number): string {
  const pawns = (Math.abs(cp) / 100).toFixed(2)
  if (pawns === '0.00') return '0.00'
  return cp > 0 ? `+${pawns}` : `−${pawns}`
}
