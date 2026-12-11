// User settings: their defaults and allowed ranges. Shared so the main process can
// validate what the renderer sends, and the settings screen (task 17) can show limits.

export interface Settings {
  /** How far (in pawns) an off-book move may trail the book move and still be playable. */
  offBookThresholdPawns: number
  /** Moves to spar against the engine after the book ends (task 14). */
  sparMoves: number
  /** The bot's strength when sparring (task 14). */
  botElo: number
  /** After a wrong drill move or a costly spar move, show the better move (task 22). */
  showBestMove: boolean
  /** In a drill, the user picks the bot's reply instead of the scheduler (task 23). */
  chooseReplies: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  offBookThresholdPawns: 0.3,
  sparMoves: 12,
  botElo: 1500,
  showBestMove: false,
  chooseReplies: false
}

/** The settings that are numbers, set with a slider. The rest are on/off switches. */
export type NumberSetting = {
  [K in keyof Settings]: Settings[K] extends number ? K : never
}[keyof Settings]

export const SETTING_RANGES: Record<NumberSetting, { min: number; max: number; step: number }> = {
  offBookThresholdPawns: { min: 0, max: 2, step: 0.05 },
  sparMoves: { min: 1, max: 40, step: 1 },
  botElo: { min: 800, max: 2500, step: 50 }
}

/** Checks one value. Returns an error message, or null if it's fine. */
export function settingError(key: keyof Settings, value: unknown): string | null {
  if (!Object.hasOwn(DEFAULT_SETTINGS, key)) return `Unknown setting ${String(key)}`
  if (typeof DEFAULT_SETTINGS[key] === 'boolean') {
    return typeof value === 'boolean' ? null : `${key} must be true or false`
  }
  const range = SETTING_RANGES[key as NumberSetting]
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${key} must be a number`
  if (value < range.min || value > range.max) {
    return `${key} must be between ${range.min} and ${range.max}`
  }
  return null
}

/** A stored value (text in the database) back to its setting's type, or undefined. */
export function parseSetting(
  key: keyof Settings,
  stored: string
): Settings[keyof Settings] | undefined {
  const value: unknown =
    typeof DEFAULT_SETTINGS[key] === 'boolean'
      ? stored === 'true'
        ? true
        : stored === 'false'
          ? false
          : undefined
      : Number(stored)
  return settingError(key, value) === null ? (value as Settings[keyof Settings]) : undefined
}
