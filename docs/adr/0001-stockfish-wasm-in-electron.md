# ADR 0001: Running Stockfish (WASM) inside Electron

_Date: 2026-12-09 · Status: Accepted · Task 3 spike_

## Context

The trainer needs Stockfish for judging off-book moves (budget: about 500 ms), sparring at a chosen Elo, and the post-game review. The spec flagged a risk: multi-threaded WASM builds need `SharedArrayBuffer`, which Chromium only enables when the page is **cross-origin isolated** (`Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`).

We tested the [`stockfish`](https://www.npmjs.com/package/stockfish) npm package, v19.0.1 (Stockfish 19), in a Web Worker in the renderer. We tried its two small "lite" builds:

| Build                      | Files (js + wasm) | Threads | Needs isolation |
| -------------------------- | ----------------- | ------- | --------------- |
| `stockfish-19-lite-single` | ≈1.8 MB           | 1       | No              |
| `stockfish-19-lite`        | ≈1.6 MB           | many    | Yes             |

The full builds (≈95 MB each) were skipped: they are slow to load and would bloat the installers, and the lite network is still far stronger than the 2500 Elo ceiling we need.

## Results

Windows 11, Electron 44. Start position, `go movetime 500`. "Load" is the time from creating the worker to `readyok`.

| Setup                                    | Isolated | lite-single                          | lite (4 threads)                     |
| ---------------------------------------- | -------- | ------------------------------------ | ------------------------------------ |
| Dev (Vite server), no headers            | No       | ✅ load 75 ms, depth 20, 0.87 M nps  | ❌ hangs (no `SharedArrayBuffer`)    |
| Dev + headers from main process          | Yes      | ✅ load 76 ms, depth 20, 0.89 M nps  | ✅ load 444 ms, depth 21, 4.17 M nps |
| Production build over `file://`          | No       | ✅ load 110 ms, depth 20, 0.90 M nps | ❌ hangs                             |
| Production build over `app://` + headers | Yes      | ✅ load 112 ms, depth 20, 0.90 M nps | ✅ load 474 ms, depth 21, 4.15 M nps |

Both builds expose the options the Elo slider needs:

- `UCI_Elo`: min **1320**, max 3190 (confirms the spec's floor of about 1320)
- `Skill Level`: 0-20, for the slider below 1320

Notes from getting there:

- Vite's `server.headers` setting did **not** make the dev window isolated. Adding the headers in the main process with `session.webRequest.onHeadersReceived` did.
- `file://` responses can't carry headers, so the production build is served from a custom privileged `app://renderer/` protocol (`src/main/appProtocol.ts`) that adds them.
- Sending a header twice (`same-origin, same-origin`) silently disables isolation. The dev header hook is limited to the Vite server's origin for this reason.
- The CSP needs `'wasm-unsafe-eval'` in `script-src` to compile the WASM.

## Decision

1. **Use `stockfish-19-lite-single` as the default engine for v1.** In the 500 ms judging budget it reaches depth 20, the same as the threaded build. It loads 4-6× faster (about 75-110 ms vs 450 ms), and it doesn't depend on cross-origin isolation, so it can't be broken by a header mistake.
2. **Keep cross-origin isolation and the `app://` protocol anyway.** They cost nothing, serving from a custom protocol is safer than `file://`, and they leave the threaded build (≈4.7× more nodes per second) available. That could speed up the post-game review if it turns out to be slow. `EngineService` should take the build name as an option.
3. Ship the engine files by copying them from `node_modules` at install time (`scripts/copy-engine.mjs` → `src/renderer/public/stockfish/`, gitignored). Stockfish's GPL license text is copied with them.

## Consequences

- With COEP `require-corp`, any resource from another origin needs a `Cross-Origin-Resource-Policy` header or it will be blocked. That's fine for v1, which is offline. Remember it if the Lichess Explorer API (a "later" item) is added.
- ~~Not yet verified in a packaged app.~~ Verified in task 4 ([ADR 0002](0002-packaging-and-sqlite.md)): `app://` serves the `.wasm` from inside `app.asar`, and both builds reply in the packaged app.
- The lower Elo range (below 1320) relies on `Skill Level`. How natural that plays is still untested (spec risk: "Low-Elo bot plays unnaturally").

## Re-running the spike

The harness is in `src/renderer/src/spike/`. Starting the app with `SMOKE_TEST=1` shows the panel, prints the results to the terminal, writes `smoke-report.json` to the app's data folder and quits (renamed from `ENGINE_SPIKE` in task 4, when the database check was added):

```powershell
$env:SMOKE_TEST='1'; npm run dev     # or: npm run build; npm start
```

```bash
SMOKE_TEST=1 npm run dev
```
