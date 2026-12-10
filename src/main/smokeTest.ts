import { app, type BrowserWindow } from 'electron'
import { writeFileSync } from 'fs'
import { join } from 'path'
import type { DbStatus } from '../shared/ipc'

// Smoke-test mode (SMOKE_TEST=1): the renderer runs the engine spike, then the main process
// writes everything to <userData>/smoke-report.json, prints it and quits. Works the same
// in dev and in an installed build, where stdout may not be visible.

export const isSmokeTest = Boolean(process.env['SMOKE_TEST'])

export function runSmokeTest(window: BrowserWindow, db: DbStatus): void {
  const engine: unknown[] = []
  let crossOriginIsolated: boolean | undefined

  window.webContents.on('console-message', (event) => {
    const msg = event.message
    console.log(`[renderer:${event.level}] ${msg}`)
    if (msg.startsWith('[spike] {')) engine.push(JSON.parse(msg.slice('[spike] '.length)))
    else if (msg.startsWith('[spike] crossOriginIsolated=')) {
      crossOriginIsolated = msg.endsWith('true')
    } else if (msg === '[spike] done') {
      const report = {
        time: new Date().toISOString(),
        packaged: app.isPackaged,
        platform: `${process.platform}-${process.arch}`,
        electron: process.versions.electron,
        url: window.webContents.getURL(),
        crossOriginIsolated,
        db,
        engine
      }
      const reportPath =
        process.env['SMOKE_REPORT_PATH'] || join(app.getPath('userData'), 'smoke-report.json')
      writeFileSync(reportPath, JSON.stringify(report, null, 2))
      console.log(`[smoke] report written to ${reportPath}`)
      console.log(JSON.stringify(report))
      app.quit()
    }
  })
}
