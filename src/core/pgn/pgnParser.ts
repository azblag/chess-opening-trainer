// A forgiving PGN reader: headers, comments, nested variations (RAVs), NAGs and several
// games per file, as real exports (ChessBase, Lichess studies, old databases) write them.
// It only reads the structure; whether moves are legal is the importer's question.

export interface PgnMove {
  /** As written, minus move-quality marks (!, ?) and with 0-0 read as O-O. */
  san: string
  /** The comments after the move, joined, with engine and clock commands removed. */
  comment?: string
  /** Alternatives to this move, each a line played from the same position. */
  variations: PgnMove[][]
}

export interface PgnGame {
  headers: Record<string, string>
  /** The main line. */
  moves: PgnMove[]
  /** Text before the first move (e.g. an intro comment). */
  comment?: string
  /** Something odd about the text, read past rather than failing the game. */
  warnings: string[]
}

type Token =
  | { kind: 'header'; name: string; value: string }
  | { kind: 'comment'; text: string; closed: boolean }
  | { kind: 'open' }
  | { kind: 'close' }
  | { kind: 'nag' }
  | { kind: 'result' }
  | { kind: 'move'; san: string }

const RESULT = /^(1-0|0-1|1\/2-1\/2|½-½|\*)$/
const MOVE_NUMBER = /^\d+\.*$/
const HEADER = /^\[\s*([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/

function* tokenize(text: string): Generator<Token> {
  let i = 0
  let lineStart = true
  while (i < text.length) {
    const c = text[i]
    if (c === '\n') {
      lineStart = true
      i++
      continue
    }
    if (/\s/.test(c)) {
      i++
      continue
    }
    const atLineStart = lineStart
    lineStart = false

    // "%" at the start of a line escapes the whole line.
    if (c === '%' && atLineStart) {
      const end = text.indexOf('\n', i)
      i = end === -1 ? text.length : end
      continue
    }
    if (c === '[') {
      const end = text.indexOf('\n', i)
      const line = text.slice(i, end === -1 ? text.length : end)
      const m = HEADER.exec(line)
      if (m) {
        yield { kind: 'header', name: m[1], value: m[2].replace(/\\(.)/g, '$1') }
        i += m[0].length
        continue
      }
      // A broken header line: skip it.
      i += line.length
      continue
    }
    if (c === '{') {
      const end = text.indexOf('}', i + 1)
      yield {
        kind: 'comment',
        text: text.slice(i + 1, end === -1 ? text.length : end),
        closed: end !== -1
      }
      i = end === -1 ? text.length : end + 1
      continue
    }
    if (c === ';') {
      const end = text.indexOf('\n', i)
      yield {
        kind: 'comment',
        text: text.slice(i + 1, end === -1 ? text.length : end),
        closed: true
      }
      i = end === -1 ? text.length : end
      continue
    }
    if (c === '(') {
      yield { kind: 'open' }
      i++
      continue
    }
    if (c === ')') {
      yield { kind: 'close' }
      i++
      continue
    }
    // A word: runs to whitespace or a delimiter.
    let j = i
    while (j < text.length && !/[\s{}();[\]]/.test(text[j])) j++
    if (j === i) {
      // A stray "]" or "}".
      i++
      continue
    }
    const word = text.slice(i, j)
    i = j
    if (/^\$\d+$/.test(word)) {
      yield { kind: 'nag' }
      continue
    }
    if (RESULT.test(word)) {
      yield { kind: 'result' }
      continue
    }
    if (MOVE_NUMBER.test(word)) continue
    // "1.e4" or "12...Nf6", the number glued to the move.
    const glued = /^\d+\.+(.+)$/.exec(word)
    const san = (glued ? glued[1] : word).replace(/[!?]+$/, '')
    // A bare glyph ("!", "?!") written apart from its move.
    if (san === '' || /^[!?]+$/.test(word)) continue
    yield { kind: 'move', san: normalizeSan(san) }
  }
}

function normalizeSan(san: string): string {
  if (/^0-0-0[+#]?$/.test(san)) return san.replace('0-0-0', 'O-O-O')
  if (/^0-0[+#]?$/.test(san)) return san.replace('0-0', 'O-O')
  return san
}

/** Comment text, minus `[%clk 0:03:00]`-style commands and extra whitespace. */
function cleanComment(text: string): string {
  return text
    .replace(/\[%[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Reads every game in a PGN file. Never throws: odd text becomes warnings. */
export function parsePgn(input: string): PgnGame[] {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const games: PgnGame[] = []

  let game: PgnGame | null = null
  // The open lines: the main line first, then each nested variation.
  let stack: PgnMove[][] = []
  let hasMovetext = false

  const finish = (): void => {
    if (game) {
      if (stack.length > 1) game.warnings.push('A variation was never closed')
      if (hasMovetext || Object.keys(game.headers).length > 0) games.push(game)
    }
    game = null
    stack = []
    hasMovetext = false
  }
  const current = (): PgnGame => {
    if (!game) {
      game = { headers: {}, moves: [], warnings: [] }
      stack = [game.moves]
    }
    return game
  }

  for (const token of tokenize(text)) {
    switch (token.kind) {
      case 'header':
        // Headers after movetext start the next game (a result was missing).
        if (hasMovetext) finish()
        current().headers[token.name] = token.value
        break
      case 'comment': {
        const g = current()
        if (!token.closed) g.warnings.push('A comment was never closed')
        const comment = cleanComment(token.text)
        if (!comment) break
        const line = stack[stack.length - 1]
        const last = line[line.length - 1]
        if (last) last.comment = last.comment ? `${last.comment} ${comment}` : comment
        else if (stack.length === 1) g.comment = g.comment ? `${g.comment} ${comment}` : comment
        break
      }
      case 'open': {
        const g = current()
        hasMovetext = true
        const line = stack[stack.length - 1]
        const last = line[line.length - 1]
        if (!last) {
          g.warnings.push('A variation came before any move, so it was skipped')
          // Read it anyway, attached to nothing, to stay in step with its ")".
          stack.push([])
          break
        }
        const variation: PgnMove[] = []
        last.variations.push(variation)
        stack.push(variation)
        break
      }
      case 'close':
        if (stack.length > 1) stack.pop()
        else current().warnings.push('A ")" had no matching "("')
        break
      case 'nag':
        break
      case 'result':
        // Ends the game, unless it's inside a variation (some exports do that).
        if (stack.length <= 1) finish()
        break
      case 'move':
        current()
        hasMovetext = true
        stack[stack.length - 1].push({ san: token.san, variations: [] })
        break
    }
  }
  finish()
  return games
}
