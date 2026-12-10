import type { Color, GameStatus } from '../../../core/game'

const name = (c: Color): string => (c === 'white' ? 'White' : 'Black')

export function statusText(status: GameStatus): string {
  switch (status.kind) {
    case 'playing':
      return `${name(status.turn)} to move`
    case 'check':
      return `${name(status.turn)} is in check`
    case 'checkmate':
      return `Checkmate. ${name(status.winner)} wins.`
    case 'draw':
      return `Draw by ${status.reason}`
  }
}
