// Reading and writing repertoires. No Electron imports, so it runs under Vitest.

import { createHash } from 'node:crypto'
import type Database from 'better-sqlite3'
import { buildOpeningTree, type CuratedOpening } from '../../core/openings'
import type { RepertoireNode } from '../../core/repertoire/RepertoireTree'
import type { RepertoireData, RepertoireSummary, StoredLine } from '../../shared/ipc'

export interface SyncResult {
  /** Openings created or updated. Unchanged ones are skipped. */
  synced: string[]
}

/**
 * Puts the curated openings into the database: new ones are added, and ones whose
 * shipped content changed are merged in, keeping the user's progress on existing lines.
 */
export function syncCuratedOpenings(
  db: Database.Database,
  openings: readonly CuratedOpening[]
): SyncResult {
  const synced: string[] = []
  const findRepertoire = db.prepare<[string], { id: number; content_hash: string | null }>(
    'SELECT id, content_hash FROM repertoires WHERE source = ?'
  )

  for (const opening of openings) {
    const source = `curated:${opening.id}`
    const hash = createHash('sha256').update(JSON.stringify(opening)).digest('hex')
    const existing = findRepertoire.get(source)
    if (existing?.content_hash === hash) continue

    db.transaction(() => {
      let repertoireId: number
      if (existing) {
        repertoireId = existing.id
        db.prepare(
          `UPDATE repertoires SET name = ?, color = ?, description = ?, eco = ?, content_hash = ?
           WHERE id = ?`
        ).run(opening.name, opening.color, opening.summary, opening.eco ?? null, hash, repertoireId)
      } else {
        repertoireId = Number(
          db
            .prepare(
              `INSERT INTO repertoires (name, color, source, description, eco, content_hash)
               VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(opening.name, opening.color, source, opening.summary, opening.eco ?? null, hash)
            .lastInsertRowid
        )
      }
      writeTree(db, repertoireId, buildOpeningTree(opening))
    })()
    synced.push(opening.id)
  }
  return { synced }
}

export interface WriteTreeResult {
  /** Moves inserted. */
  newMoves: number
  /** Leaves that got a new line. */
  newLines: number
}

/**
 * Merges a tree into a repertoire's nodes: existing moves are kept, new ones are added,
 * and every leaf gets a line. Notes on existing moves are replaced (curated content, which
 * the app owns) or only filled in where missing (imports, which mustn't overwrite yours).
 */
export function writeTree(
  db: Database.Database,
  repertoireId: number,
  tree: { root: RepertoireNode },
  notes: 'replace' | 'fill' = 'replace'
): WriteTreeResult {
  const result: WriteTreeResult = { newMoves: 0, newLines: 0 }
  const findRoot = db.prepare<[number], { id: number }>(
    'SELECT id FROM nodes WHERE repertoire_id = ? AND parent_id IS NULL'
  )
  const insertRoot = db.prepare(
    'INSERT INTO nodes (repertoire_id, parent_id, ply, fen) VALUES (?, NULL, 0, ?)'
  )
  const findMove = db.prepare<[number, number, string], { id: number }>(
    'SELECT id FROM nodes WHERE repertoire_id = ? AND parent_id = ? AND san = ?'
  )
  const insertMove = db.prepare(
    `INSERT INTO nodes (repertoire_id, parent_id, ply, san, uci, fen, annotation)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  const setAnnotation = db.prepare(
    notes === 'replace'
      ? 'UPDATE nodes SET annotation = ? WHERE id = ?'
      : 'UPDATE nodes SET annotation = ? WHERE id = ? AND annotation IS NULL'
  )
  const addLine = db.prepare(
    'INSERT OR IGNORE INTO lines (repertoire_id, leaf_node_id) VALUES (?, ?)'
  )

  const rootId =
    findRoot.get(repertoireId)?.id ??
    Number(insertRoot.run(repertoireId, tree.root.fen).lastInsertRowid)

  const walk = (node: RepertoireNode, nodeId: number): void => {
    if (node.children.length === 0 && node.parent) {
      result.newLines += addLine.run(repertoireId, nodeId).changes
    }
    for (const child of node.children) {
      const san = child.san as string
      const found = findMove.get(repertoireId, nodeId, san)
      let childId: number
      if (found) {
        childId = found.id
        if (notes === 'replace' || child.annotation) {
          setAnnotation.run(child.annotation ?? null, childId)
        }
      } else {
        childId = Number(
          insertMove.run(
            repertoireId,
            nodeId,
            child.ply,
            san,
            child.uci,
            child.fen,
            child.annotation ?? null
          ).lastInsertRowid
        )
        result.newMoves++
      }
      walk(child, childId)
    }
  }
  // A line whose leaf later gains moves (a curated line made longer) keeps its row and
  // history; the scheduler (task 11) only drills lines that still end at a leaf.
  walk(tree.root, rootId)
  return result
}

export function listRepertoires(db: Database.Database): RepertoireSummary[] {
  return db
    .prepare<
      [],
      {
        id: number
        name: string
        color: 'white' | 'black'
        source: string
        description: string | null
        lineCount: number
      }
    >(
      `SELECT r.id, r.name, r.color, r.source, r.description,
              (SELECT COUNT(*) FROM lines l WHERE l.repertoire_id = r.id) AS lineCount
       FROM repertoires r
       ORDER BY r.id`
    )
    .all()
}

export function getRepertoire(db: Database.Database, id: number): RepertoireData | null {
  const summary = listRepertoires(db).find((r) => r.id === id)
  if (!summary) return null
  const rows = db
    .prepare<
      [number],
      { id: number; parentId: number | null; san: string | null; annotation: string | null }
    >(
      `SELECT id, parent_id AS parentId, san, annotation FROM nodes
       WHERE repertoire_id = ? ORDER BY ply, id`
    )
    .all(id)
  const root = rows.find((r) => r.parentId === null)
  if (!root) return null
  const lines = db
    .prepare<[number], StoredLine>(
      `SELECT id, leaf_node_id AS leafNodeId, ease, interval_days AS intervalDays,
              due_at AS dueAt, reps, lapses
       FROM lines WHERE repertoire_id = ? ORDER BY id`
    )
    .all(id)
  return {
    ...summary,
    rootId: root.id,
    lines,
    moves: rows
      .filter((r) => r.parentId !== null)
      .map((r) => ({
        id: r.id,
        parentId: r.parentId as number,
        san: r.san as string,
        annotation: r.annotation
      }))
  }
}
