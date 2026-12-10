// User settings: their defaults and allowed ranges. Shared so the main process can
// validate what the renderer sends, and the settings screen (task 17) can show limits.

export interface Settings {
  /** How far (in pawns) an off-book move may trail the book move and still be playable. */
  offBookThresholdPawns: number
  /** Moves to spar against the engine after the book ends (task 14). */
  sparMoves: number
  /** The bot's strength when sparring (task 14). */
  botElo: number
}

export const DEFAULT_SETTINGS: Settings = {
  offBookThresholdPawns: 0.3,
  sparMoves: 12,
  botElo: 1500
}

export const SETTING_RANGES: Record<keyof Settings, { min: number; max: number; step: number }> = {
  offBookThresholdPawns: { min: 0, max: 2, step: 0.05 },
  sparMoves: { min: 1, max: 40, step: 1 },
  botElo: { min: 800, max: 2500, step: 50 }
}

/** Checks one value against its range. Returns an error message, or null if it's fine. */
export function settingError(key: keyof Settings, value: unknown): string | null {
  const range = SETTING_RANGES[key]
  if (!range) return `Unknown setting ${String(key)}`
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${key} must be a number`
  if (value < range.min || value > range.max) {
    return `${key} must be between ${range.min} and ${range.max}`
  }
  return null
}
