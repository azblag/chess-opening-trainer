// What the home screen shows per repertoire. No Electron imports, so it runs under Vitest.

import type Database from 'better-sqlite3'
import type { RepertoireOverview } from '../../shared/ipc'

/**
 * Each repertoire with its drillable lines (those still ending at a leaf): how many are
 * due by `until` (the end of the user's day), how many were never drilled, and how often
 * drills of it were passed.
 */
export function getOverview(db: Database.Database, until: Date): RepertoireOverview[] {
  const rows = db
    .prepare<[string], Omit<RepertoireOverview, 'accuracy' | 'attempts'>>(
      `SELECT r.id, r.name, r.color, r.source, r.description,
              COUNT(l.id) AS lineCount,
              COALESCE(SUM(l.due_at IS NOT NULL AND l.due_at <= ?), 0) AS due,
              COALESCE(SUM(l.due_at IS NULL AND l.id IS NOT NULL), 0) AS fresh
       FROM repertoires r
       LEFT JOIN lines l ON l.repertoire_id = r.id
         AND NOT EXISTS (SELECT 1 FROM nodes c WHERE c.parent_id = l.leaf_node_id)
       GROUP BY r.id
       ORDER BY r.id`
    )
    .all(until.toISOString())
  const results = new Map(
    db
      .prepare<[], { repertoireId: number; attempts: number; passes: number }>(
        `SELECT l.repertoire_id AS repertoireId, COUNT(*) AS attempts,
                SUM(a.result = 'pass') AS passes
         FROM attempts a JOIN lines l ON l.id = a.line_id
         GROUP BY l.repertoire_id`
      )
      .all()
      .map((r) => [r.repertoireId, r])
  )
  return rows.map((row) => {
    const result = results.get(row.id)
    return {
      ...row,
      attempts: result?.attempts ?? 0,
      accuracy: result ? result.passes / result.attempts : null
    }
  })
}
