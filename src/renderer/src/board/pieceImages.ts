import cburnettCss from 'chessground/assets/chessground.cburnett.css?raw'
import type { Color } from '../../../core/game'

export type PieceRole = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'

// The board's piece set only exists as data URIs inside chessground's stylesheet.
// Pull them out once so other UI (the promotion picker) shows the same pieces.
const images = new Map<string, string>()
for (const match of cburnettCss.matchAll(
  /piece\.(\w+)\.(white|black)\s*\{\s*background-image:\s*url\('([^']+)'\)/g
)) {
  images.set(`${match[1]}.${match[2]}`, match[3])
}

export function pieceImage(role: PieceRole, color: Color): string {
  return images.get(`${role}.${color}`) ?? ''
}
