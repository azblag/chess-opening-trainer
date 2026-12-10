// Copies the Stockfish WASM builds from node_modules into the renderer's public folder,
// so Vite serves them in dev and bundles them in production. The copies are gitignored.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'node_modules', 'stockfish', 'bin')
const outDir = join(root, 'src', 'renderer', 'public', 'stockfish')

const builds = ['stockfish-19-lite-single', 'stockfish-19-lite']

mkdirSync(outDir, { recursive: true })
for (const build of builds) {
  for (const ext of ['.js', '.wasm']) {
    copyFileSync(join(srcDir, build + ext), join(outDir, build + ext))
  }
}
copyFileSync(join(root, 'node_modules', 'stockfish', 'Copying.txt'), join(outDir, 'Copying.txt'))
console.log(`Copied ${builds.length} Stockfish builds to ${outDir}`)
