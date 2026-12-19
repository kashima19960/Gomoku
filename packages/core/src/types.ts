export const BOARD_SIZE = 15

export type Stone = 0 | 1 | 2
export type PlayerStone = 1 | 2

export const EMPTY: Stone = 0
export const BLACK: PlayerStone = 1
export const WHITE: PlayerStone = 2

export type RuleType = 'freestyle' | 'standard' | 'renju'

export interface Coord {
  x: number
  y: number
}

export interface Move extends Coord {
  stone: PlayerStone
  step: number
}

export type GameStatus = 'playing' | 'black_win' | 'white_win' | 'draw'

export interface GameSnapshot {
  size: number
  board: Stone[]
  currentTurn: PlayerStone
  status: GameStatus
  rule: RuleType
  moves: Move[]
  winLine: Coord[] | null
  lastMove: Move | null
}

export function oppositeStone(stone: PlayerStone): PlayerStone {
  return stone === BLACK ? WHITE : BLACK
}
