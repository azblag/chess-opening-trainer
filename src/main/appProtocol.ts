import { net, protocol } from 'electron'
import { join, relative, isAbsolute } from 'path'
import { pathToFileURL } from 'url'

// The production renderer is served from app://renderer/ instead of file://, so every
// response can carry the cross-origin isolation headers that SharedArrayBuffer (and so
// multi-threaded Stockfish) needs. file:// responses can't carry headers.

export const APP_SCHEME = 'app'
export const APP_ORIGIN = `${APP_SCHEME}://renderer`

export const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp'
} as const

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json'
}

/** Must run before the app's `ready` event. */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true }
    }
  ])
}

/** Serves files from `rootDir` at app://renderer/. Call after `ready`. */
export function handleAppProtocol(rootDir: string): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const { pathname } = new URL(request.url)
    const filePath = join(rootDir, decodeURIComponent(pathname))

    // Refuse anything that resolves outside rootDir (e.g. ../ traversal).
    const rel = relative(rootDir, filePath)
    if (rel.startsWith('..') || isAbsolute(rel)) {
      return new Response('Not found', { status: 404 })
    }

    const response = await net.fetch(pathToFileURL(filePath).toString())
    const headers = new Headers(response.headers)
    for (const [name, value] of Object.entries(ISOLATION_HEADERS)) headers.set(name, value)
    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
    if (MIME_TYPES[ext]) headers.set('Content-Type', MIME_TYPES[ext])

    return new Response(response.body, { status: response.status, headers })
  })
}
