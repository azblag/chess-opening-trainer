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

/** Fails the run. On GitHub Actions the reason also shows as an annotation on the run. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- plain JS
function fail(message) {
  console.error(message)
  if (process.env.GITHUB_ACTIONS) {
    const title = `Smoke test (${only ?? process.platform})`
    console.log(`::error title=${title}::${message.replace(/\r?\n/g, '%0A')}`)
  }
  process.exit(1)
}

const exe = candidates?.find((p) => existsSync(p))
if (!exe) fail(`No packaged app found. Looked for:\n  ${(candidates ?? []).join('\n  ')}`)

const reportPath = join(tmpdir(), `smoke-report-${process.pid}.json`)
rmSync(reportPath, { force: true })

// CI Linux runners can't use Chromium's SUID sandbox helper.
const args = process.platform === 'linux' ? ['--no-sandbox'] : []
console.log(`Launching ${exe}`)
const child = spawn(exe, args, {
  env: { ...process.env, SMOKE_TEST: '1', SMOKE_REPORT_PATH: reportPath },
  stdio: 'inherit'
})

child.on('error', (e) => fail(`Couldn't start ${exe}: ${e.message}`))

const timer = setTimeout(() => {
  child.kill()
  fail(`App did not finish within ${TIMEOUT_MS / 1000} s`)
}, TIMEOUT_MS)

child.on('exit', (code, signal) => {
  clearTimeout(timer)
  if (!existsSync(reportPath)) {
    fail(`App exited (code ${code}, signal ${signal}) without writing its report`)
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
  const failed = checks.filter(([, pass]) => !pass).map(([name]) => name)
  if (failed.length) fail(`Failed: ${failed.join(', ')}. Report: ${JSON.stringify(report)}`)
  process.exit(0)
})
