import { ipcMain } from 'electron'
import type Database from 'better-sqlite3'
import { IPC, type DbStatus } from '../../shared/ipc'
import { getRepertoire, listRepertoires } from './repertoires'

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
}
