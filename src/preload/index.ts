import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IPC, type AppApi } from '../shared/ipc'

// The only bridge between the renderer and the main process (database, files).
const api: AppApi = {
  getDbStatus: () => ipcRenderer.invoke(IPC.dbStatus),
  listRepertoires: () => ipcRenderer.invoke(IPC.listRepertoires),
  getRepertoire: (id) => ipcRenderer.invoke(IPC.getRepertoire, id),
  recordAttempt: (attempt) => ipcRenderer.invoke(IPC.recordAttempt, attempt),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  updateSettings: (changes) => ipcRenderer.invoke(IPC.updateSettings, changes),
  saveGame: (game) => ipcRenderer.invoke(IPC.saveGame, game),
  setGameReview: (id, review) => ipcRenderer.invoke(IPC.setGameReview, id, review),
  listGames: (limit) => ipcRenderer.invoke(IPC.listGames, limit),
  importPgn: (input) => ipcRenderer.invoke(IPC.importPgn, input),
  getOverview: (until) => ipcRenderer.invoke(IPC.getOverview, until)
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
