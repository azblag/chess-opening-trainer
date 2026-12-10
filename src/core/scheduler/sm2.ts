// Spaced repetition for repertoire lines, using SM-2 (the SuperMemo 2 algorithm).
//
// Every finished drill of a line is a review. A line with no mistakes passes; any
// mistake fails it, so it is due again at once and its ease drops. Passed lines come
// back after 1 day, then 6, then the interval times the ease.

export interface LineSchedule {
  /** How quickly intervals grow. Starts at 2.5, never below 1.3. */
  ease: number
  intervalDays: number
  /** ISO time the line is next due. Null for a line never drilled. */
  dueAt: string | null
  /** Passes in a row. */
  reps: number
  /** Times the line was failed after it had been learned. */
  lapses: number
}

export const NEW_LINE: LineSchedule = {
  ease: 2.5,
  intervalDays: 0,
  dueAt: null,
  reps: 0,
  lapses: 0
}

export const MIN_EASE = 1.3
const DAY_MS = 24 * 60 * 60 * 1000

/** SM-2 quality, 0-5, from the mistakes made in one drill of a line. Below 3 is a fail. */
export function qualityFor(mistakes: number): number {
  if (mistakes <= 0) return 5
  if (mistakes === 1) return 2
  if (mistakes === 2) return 1
  return 0
}

export interface ReviewResult {
  schedule: LineSchedule
  passed: boolean
}

export function review(schedule: LineSchedule, mistakes: number, now: Date): ReviewResult {
  const q = qualityFor(mistakes)
  const ease = Math.max(MIN_EASE, schedule.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  const passed = q >= 3

  if (!passed) {
    return {
      passed,
      schedule: {
        ease,
        intervalDays: 0,
        // Due again straight away, so the bot steers back into it.
        dueAt: now.toISOString(),
        reps: 0,
        lapses: schedule.reps > 0 ? schedule.lapses + 1 : schedule.lapses
      }
    }
  }

  const reps = schedule.reps + 1
  const intervalDays =
    reps === 1 ? 1 : reps === 2 ? 6 : Math.round(schedule.intervalDays * schedule.ease)
  return {
    passed,
    schedule: {
      ease,
      intervalDays,
      dueAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
      reps,
      lapses: schedule.lapses
    }
  }
}

/** Whether the line should be drilled now. New lines are due. */
export function isDue(schedule: LineSchedule, now: Date): boolean {
  return schedule.dueAt === null || Date.parse(schedule.dueAt) <= now.getTime()
}

/**
 * How urgently a line wants drilling: the days it is overdue (negative if it isn't due
 * yet, 0 for a new line), plus a bonus for weak lines (low ease, past lapses). So
 * failed and overdue lines beat new ones, and new ones beat lines not yet due.
 */
export function urgency(schedule: LineSchedule, now: Date): number {
  const overdueDays =
    schedule.dueAt === null ? 0 : (now.getTime() - Date.parse(schedule.dueAt)) / DAY_MS
  const weakness = 2 * (NEW_LINE.ease - schedule.ease) + 0.5 * schedule.lapses
  return overdueDays + Math.max(0, weakness)
}
