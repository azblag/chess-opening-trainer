# ADR 0002: Packaging with electron-builder and better-sqlite3

_Date: 2026-12-09 · Status: Accepted · Task 4 spike_

## Context

The spec flagged two packaging risks: better-sqlite3 is a native module that might need rebuilding for Electron on every OS in CI, and the Stockfish engine (ADR 0001) hadn't been tried inside a packaged app, where the renderer's files sit inside `app.asar`.

## Findings

**better-sqlite3 needs no rebuild.** Version 13.2.0 ships precompiled binaries for every OS and CPU in `prebuilds/`. It has no install script and no `node-gyp` step, and the binary loaded in Electron 44 as-is. That happened in dev, in the packaged Windows app, and in the packaged apps on all three CI runners (Windows, macOS arm64, Linux x64), where the smoke test passed every check. electron-builder automatically unpacks the `.node` files to `app.asar.unpacked/`. `npmRebuild: false` in `electron-builder.yml` can stay.

**The engine works from inside `app.asar`.** The `app://` protocol handler (`net.fetch` on a `file://` path inside the asar) serves the `.wasm` files correctly. The packaged Windows app reported: cross-origin isolated, lite-single loaded in 74 ms, lite (threaded) in 447 ms, both at depth 20-21 in 500 ms.

**Size.** The first package had a 210 MB `app.asar` because `stockfish` was a runtime dependency, so both 95 MB full builds were packed. The app only needs the two lite builds, which `scripts/copy-engine.mjs` copies into the renderer at install time. So `stockfish` is now a **devDependency**, and better-sqlite3's C sources are excluded too. Result: `app.asar` is **4.5 MB**, and the Windows installer is **124 MB** (almost all of it Electron itself).

**Data folder.** Electron names the data folder after `name` in `package.json`, not `productName`, so dev runs and an installed app shared one database. Dev runs now use `<userData>-dev`:

| Run                         | Database (Windows)                               |
| --------------------------- | ------------------------------------------------ |
| Installed / packaged app    | `%APPDATA%\chess-opening-trainer\trainer.db`     |
| `npm run dev` / `npm start` | `%APPDATA%\chess-opening-trainer-dev\trainer.db` |

(macOS: `~/Library/Application Support/…`, Linux: `~/.config/…`.)

## Decision

- Keep better-sqlite3 13 with its prebuilt binaries, and no rebuild step.
- Keep everything the renderer needs at runtime (engine files) out of `dependencies`. Only modules the **main process** loads (better-sqlite3) belong there.
- The **Package** workflow (`.github/workflows/package.yml`) builds unsigned installers on Windows, macOS and Linux. It launches each packaged app with `SMOKE_TEST=1` (`scripts/smoke-packaged.mjs`), fails if the database or either engine doesn't work, and uploads the installers as artifacts. It runs on pull requests that touch packaging files, and by hand from the Actions tab. Publishing to Releases on a tag comes in task 20.

## Consequences

- All eight OS/CPU binaries of better-sqlite3 (about 16 MB) are packed into every installer. Trimming them per platform is possible but not worth the config yet.
- Installers are unsigned (a spec non-goal). Windows SmartScreen and macOS Gatekeeper will warn; the README must explain how to open the app (task 21).
- The real schema, migrations and typed IPC come in task 10. `src/main/db.ts` is a spike that only counts launches. (Since replaced: see [ADR 0003](0003-repertoire-storage.md).)

## Addendum (task 6): npm compiles it anyway when it can

The claim above that there is "no node-gyp step" is only half true. The package sets `"gypfile": false`, but npm 11 still runs `node-gyp rebuild` on install because the package contains a `binding.gyp`. Where a C++ toolchain is present (all three CI runners), that compile succeeds, and better-sqlite3's loader prefers the compiled `build/Release` binary over `prebuilds/`. Both are Node-API binaries, so either one works in Electron, and the smoke test passing on all three OSes still holds.

Where the compile fails (a Windows machine with Visual Studio but without the Windows SDK it targets), `npm ci` fails. Two changes follow:

- `electron-builder install-app-deps` is dropped from `postinstall`. It only recompiled the same module, which this ADR found unnecessary, and it failed on such machines too.
- CONTRIBUTING.md documents installing with `--ignore-scripts` and then running `npm run postinstall`, which uses the prebuilt binary.

## Running the checks locally

```bash
npm run build:unpack      # packaged app in dist/win-unpacked (or mac/linux equivalents)
npm run smoke:packaged    # launches it in smoke-test mode and checks the report
```

## Addendum (task 20): one binary per CPU, and releases

The addendum above found that npm compiles better-sqlite3 on machines with a C++ toolchain, and that the loader prefers that compiled `build/Release` binary over `prebuilds/`. That would break the Intel Mac build: the macOS runner is Apple silicon, so the compiled binary is arm64. `build/` is now excluded from the package, so every app loads the prebuilt binary for its own CPU. The Package workflow smoke-tests the Intel build too, under Rosetta.

Releases come from the Release workflow on a `v*` tag. It reuses the Package workflow (now callable) and publishes its installers. See [releasing.md](../releasing.md).
