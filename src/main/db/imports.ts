// Importing PGN files as repertoires. No Electron imports, so it runs under Vitest.

import type Database from 'better-sqlite3'
import { MAX_PGN_BYTES, treeFromPgn } from '../../core/pgn/pgnImporter'
import type { PgnImportInput, PgnImportSummary } from '../../shared/ipc'
import { writeTree } from './repertoires'

const MAX_NAME = 100

/**
 * Imports a PGN file: into a new repertoire, or merged into an existing one (`intoId`).
 * All or nothing: a file with nothing legal to import creates nothing.
 */
export function importPgnFile(db: Database.Database, input: PgnImportInput): PgnImportSummary {
  const { text, fileName, intoId } = input
  if (typeof text !== 'string' || text.length > MAX_PGN_BYTES) {
    throw new Error('Invalid PGN text')
  }
  if (typeof fileName !== 'string' || fileName.length > 255) throw new Error('Invalid file name')

  let target: { id: number; name: string; color: 'white' | 'black' } | undefined
  if (intoId !== undefined) {
    if (!Number.isInteger(intoId)) throw new Error('Invalid repertoire id')
    target = db
      .prepare<[number], { id: number; name: string; color: 'white' | 'black' }>(
        'SELECT id, name, color FROM repertoires WHERE id = ?'
      )
      .get(intoId)
    if (!target) throw new Error(`No repertoire with id ${intoId}`)
  }
  const name = target?.name ?? String(input.name ?? '').trim()
  const color = target?.color ?? input.color
  if (!name || name.length > MAX_NAME) throw new Error('Give the repertoire a name')
  if (color !== 'white' && color !== 'black') throw new Error('Invalid color')

  const { tree, report } = treeFromPgn(text, color)
  const base = {
    repertoireName: name,
    games: report.games,
    imported: report.imported,
    truncated: report.truncated,
    skipped: report.skipped,
    warnings: report.warnings
  }
  if (report.failure) {
    return { ...base, newMoves: 0, mergedMoves: 0, newLines: 0, failure: report.failure }
  }

  return db.transaction((): PgnImportSummary => {
    const repertoireId =
      target?.id ??
      Number(
        db
          .prepare(`INSERT INTO repertoires (name, color, source, description) VALUES (?, ?, ?, ?)`)
          .run(name, color, uniqueSource(db, fileName), `Imported from ${fileName}.`)
          .lastInsertRowid
      )
    const written = writeTree(db, repertoireId, tree, 'fill')
    const total = report.newMoves + report.mergedMoves
    return {
      ...base,
      repertoireId,
      newMoves: written.newMoves,
      // Repeats within the file, and moves the repertoire already had.
      mergedMoves: total - written.newMoves,
      newLines: written.newLines
    }
  })()
}

/** `import:<file name>`, numbered if that file was imported before. */
function uniqueSource(db: Database.Database, fileName: string): string {
  const taken = db.prepare<[string], { id: number }>('SELECT id FROM repertoires WHERE source = ?')
  const base = `import:${fileName}`
  if (!taken.get(base)) return base
  for (let n = 2; ; n++) {
    const source = `${base} (${n})`
    if (!taken.get(source)) return source
  }
}
