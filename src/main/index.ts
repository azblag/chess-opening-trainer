import { app, shell, BrowserWindow, session } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { APP_ORIGIN, ISOLATION_HEADERS, handleAppProtocol, registerAppScheme } from './appProtocol'
import type { DbStatus } from '../shared/ipc'
import { registerDatabaseIpc } from './db/ipc'
import { openDatabase } from './db/database'
import { isSmokeTest, runSmokeTest } from './smokeTest'

registerAppScheme()

// Keep development data (database, reports) apart from an installed copy of the app,
// unless a data folder was given explicitly (the end-to-end tests pass one each).
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', `${app.getPath('userData')}-dev`)
}

function createWindow(dbStatus: DbStatus): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#161512',
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  if (isSmokeTest) runSmokeTest(mainWindow, dbStatus)

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Dev: the Vite dev server (with HMR). Production: the built files over app://.
  const hash = isSmokeTest ? '#engine-spike' : ''
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + hash)
  } else {
    mainWindow.loadURL(`${APP_ORIGIN}/index.html${hash}`)
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.chessopeningtrainer.app')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  handleAppProtocol(join(__dirname, '../renderer'))

  // In dev the renderer comes from the Vite server over http, so add the same
  // cross-origin isolation headers to its responses. Only for that server: app://
  // responses already have them, and a duplicated header value is ignored by Chromium.
  const devServerUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
  if (devServerUrl) {
    const filter = { urls: [`${new URL(devServerUrl).origin}/*`] }
    session.defaultSession.webRequest.onHeadersReceived(filter, (details, callback) => {
      const isolation = Object.fromEntries(
        Object.entries(ISOLATION_HEADERS).map(([name, value]) => [name, [value]])
      )
      callback({ responseHeaders: { ...details.responseHeaders, ...isolation } })
    })
  }

  const { db, status: dbStatus } = openDatabase(join(app.getPath('userData'), 'trainer.db'))
  if (!dbStatus.ok) console.error(`[db] failed to open ${dbStatus.path}: ${dbStatus.error}`)
  registerDatabaseIpc(db, dbStatus)
  app.on('will-quit', () => db?.close())

  createWindow(dbStatus)

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow(dbStatus)
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
