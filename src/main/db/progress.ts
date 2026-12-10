// Recording drill results. No Electron imports, so it runs under Vitest.

import type Database from 'better-sqlite3'
import { review } from '../../core/scheduler/sm2'
import type { AttemptInput, AttemptResult, StoredLine } from '../../shared/ipc'

const SELECT_LINE = `SELECT id, leaf_node_id AS leafNodeId, ease, interval_days AS intervalDays,
                            due_at AS dueAt, reps, lapses
                     FROM lines WHERE id = ?`

/** Logs the attempt and reschedules the line with SM-2, in one transaction. */
export function recordAttempt(
  db: Database.Database,
  { lineId, mistakes }: AttemptInput,
  now: Date = new Date()
): AttemptResult {
  if (!Number.isInteger(lineId) || !Number.isInteger(mistakes) || mistakes < 0) {
    throw new Error('Invalid attempt')
  }
  return db.transaction((): AttemptResult => {
    const line = db.prepare<[number], StoredLine>(SELECT_LINE).get(lineId)
    if (!line) throw new Error(`No line with id ${lineId}`)

    const { schedule, passed } = review(line, mistakes, now)
    db.prepare(
      `UPDATE lines SET ease = ?, interval_days = ?, due_at = ?, reps = ?, lapses = ?
       WHERE id = ?`
    ).run(
      schedule.ease,
      schedule.intervalDays,
      schedule.dueAt,
      schedule.reps,
      schedule.lapses,
      lineId
    )
    db.prepare('INSERT INTO attempts (line_id, at, mistakes, result) VALUES (?, ?, ?, ?)').run(
      lineId,
      now.toISOString(),
      mistakes,
      passed ? 'pass' : 'fail'
    )
    return { passed, line: { ...line, ...schedule } }
  })()
}
