import { ipcMain } from 'electron'
import type Database from 'better-sqlite3'
import { IPC, type DbStatus } from '../../shared/ipc'
import { listGames, saveGame, setGameReview } from './games'
import { importPgnFile } from './imports'
import { getOverview } from './overview'
import { recordAttempt } from './progress'
import { getRepertoire, listRepertoires } from './repertoires'
import { getSettings, updateSettings } from './settings'

/** The database calls the renderer may make. They reject if the database failed to open. */
export function registerDatabaseIpc(db: Database.Database | null, status: DbStatus): void {
  const need = (): Database.Database => {
    if (!db) throw new Error(`The database could not be opened: ${status.error ?? 'unknown error'}`)
    return db
  }

  ipcMain.handle(IPC.dbStatus, () => status)
  ipcMain.handle(IPC.listRepertoires, () => listRepertoires(need()))
  ipcMain.handle(IPC.getRepertoire, (_event, id: unknown) => {
    if (typeof id !== 'number' || !Number.isInteger(id)) throw new Error('Invalid repertoire id')
    return getRepertoire(need(), id)
  })
  ipcMain.handle(IPC.recordAttempt, (_event, attempt: unknown) => {
    const { lineId, mistakes } = (attempt ?? {}) as Record<string, unknown>
    if (typeof lineId !== 'number' || typeof mistakes !== 'number') {
      throw new Error('Invalid attempt')
    }
    return recordAttempt(need(), { lineId, mistakes })
  })
  ipcMain.handle(IPC.getSettings, () => getSettings(need()))
  ipcMain.handle(IPC.updateSettings, (_event, changes: unknown) => {
    if (typeof changes !== 'object' || changes === null) throw new Error('Invalid settings')
    return updateSettings(need(), changes)
  })
  ipcMain.handle(IPC.saveGame, (_event, game: unknown) => {
    if (typeof game !== 'object' || game === null) throw new Error('Invalid game')
    const { id, pgn, botElo } = game as Record<string, unknown>
    return saveGame(need(), {
      id: id as number | undefined,
      pgn: pgn as string,
      botElo: botElo as number
    })
  })
  ipcMain.handle(IPC.setGameReview, (_event, id: unknown, review: unknown) =>
    setGameReview(need(), id as number, review)
  )
  ipcMain.handle(IPC.getOverview, (_event, until: unknown) => {
    const date = new Date(typeof until === 'string' ? until : NaN)
    if (Number.isNaN(date.getTime())) throw new Error('Invalid date')
    return getOverview(need(), date)
  })
  ipcMain.handle(IPC.importPgn, (_event, input: unknown) => {
    if (typeof input !== 'object' || input === null) throw new Error('Invalid import')
    const { fileName, text, name, color, intoId } = input as Record<string, unknown>
    return importPgnFile(need(), {
      fileName: fileName as string,
      text: text as string,
      name: name as string | undefined,
      color: color as 'white' | 'black' | undefined,
      intoId: intoId as number | undefined
    })
  })
  ipcMain.handle(IPC.listGames, (_event, limit: unknown) =>
    listGames(need(), typeof limit === 'number' && Number.isFinite(limit) ? limit : undefined)
  )
}
