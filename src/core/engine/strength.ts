// Maps the bot-strength slider (Elo) to Stockfish UCI options.
//
// Stockfish's own UCI_Elo only goes down to 1320 (see docs/adr/0001), so below that
// we switch strength limiting off and use Skill Level plus a shallow depth cap instead.

export const MIN_ELO = 800
export const MAX_ELO = 2500
/** Lowest value Stockfish accepts for UCI_Elo. */
export const UCI_ELO_FLOOR = 1320

export interface StrengthSettings {
  /** UCI options to set, in order. */
  options: ReadonlyArray<readonly [name: string, value: string]>
  /** Extra `go depth` cap, used only below the UCI_Elo floor. */
  depth?: number
}

/** Options for an unrestricted engine, used for analysis. */
export const FULL_STRENGTH: StrengthSettings = {
  options: [
    ['UCI_LimitStrength', 'false'],
    ['Skill Level', '20']
  ]
}

export function strengthSettings(elo: number): StrengthSettings {
  const clamped = Math.round(Math.min(MAX_ELO, Math.max(MIN_ELO, elo)))

  if (clamped >= UCI_ELO_FLOOR) {
    return {
      options: [
        ['Skill Level', '20'],
        ['UCI_LimitStrength', 'true'],
        ['UCI_Elo', String(clamped)]
      ]
    }
  }

  // 800 → skill 0, depth 1; just under 1320 → skill 10, depth 5.
  const t = (clamped - MIN_ELO) / (UCI_ELO_FLOOR - MIN_ELO)
  return {
    options: [
      ['UCI_LimitStrength', 'false'],
      ['Skill Level', String(Math.round(t * 10))]
    ],
    depth: 1 + Math.round(t * 4)
  }
}
