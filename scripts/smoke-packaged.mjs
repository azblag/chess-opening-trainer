// Launches the packaged (unpacked-dir) app from dist/ in smoke-test mode and checks its report:
// the SQLite database opened and Stockfish replied. Used by the package workflow on each OS.
//   node scripts/smoke-packaged.mjs            (on Linux CI: xvfb-run -a node ...)
//   node scripts/smoke-packaged.mjs mac        checks dist/mac (the Intel build on a Mac)
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const TIMEOUT_MS = 90_000

// An optional folder in dist/ to check, e.g. "mac" for the Intel build on an Apple silicon Mac.
const only = process.argv[2]
const candidates = {
  win32: [join(dist, 'win-unpacked', 'chess-opening-trainer.exe')],
  darwin: (only ? [only] : ['mac-arm64', 'mac']).map((d) =>
    join(dist, d, 'Chess Opening Trainer.app', 'Contents', 'MacOS', 'Chess Opening Trainer')
  ),
  linux: [join(dist, 'linux-unpacked', 'chess-opening-trainer')]
}[process.platform]

const exe = candidates?.find((p) => existsSync(p))
if (!exe) {
  console.error(`No packaged app found. Looked for:\n  ${(candidates ?? []).join('\n  ')}`)
  process.exit(1)
}

const reportPath = join(tmpdir(), `smoke-report-${process.pid}.json`)
rmSync(reportPath, { force: true })

// CI Linux runners can't use Chromium's SUID sandbox helper.
const args = process.platform === 'linux' ? ['--no-sandbox'] : []
console.log(`Launching ${exe}`)
const child = spawn(exe, args, {
  env: { ...process.env, SMOKE_TEST: '1', SMOKE_REPORT_PATH: reportPath },
  stdio: 'inherit'
})

const timer = setTimeout(() => {
  console.error(`App did not finish within ${TIMEOUT_MS / 1000} s`)
  child.kill()
  process.exit(1)
}, TIMEOUT_MS)

child.on('exit', (code) => {
  clearTimeout(timer)
  if (!existsSync(reportPath)) {
    console.error(`App exited (code ${code}) without writing ${reportPath}`)
    process.exit(1)
  }
  const report = JSON.parse(readFileSync(reportPath, 'utf8'))
  console.log(JSON.stringify(report, null, 2))

  const single = report.engine?.find((e) => e.build === 'stockfish-19-lite-single')
  const threaded = report.engine?.find((e) => e.build === 'stockfish-19-lite')
  const checks = [
    ['app is packaged', report.packaged === true],
    ['database opened', report.db?.ok === true],
    ['page is cross-origin isolated', report.crossOriginIsolated === true],
    ['single-threaded engine replied', single?.ok === true],
    ['multi-threaded engine replied', threaded?.ok === true]
  ]
  for (const [name, pass] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`)
  process.exit(checks.every(([, pass]) => pass) ? 0 : 1)
})
