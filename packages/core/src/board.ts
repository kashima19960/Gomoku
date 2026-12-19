import { BLACK, BOARD_SIZE, type Coord, EMPTY, type RuleType, type Stone } from './types'

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]

export function createEmptyBoard(size: number = BOARD_SIZE): Stone[] {
  return new Array<Stone>(size * size).fill(EMPTY)
}

export function isInsideBoard(x: number, y: number, size: number = BOARD_SIZE): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < size && y < size
}

export function getStone(
  board: readonly Stone[],
  x: number,
  y: number,
  size: number = BOARD_SIZE,
): Stone {
  if (!isInsideBoard(x, y, size)) {
    return EMPTY
  }
  return board[y * size + x] ?? EMPTY
}

export function setStone(
  board: Stone[],
  x: number,
  y: number,
  stone: Stone,
  size: number = BOARD_SIZE,
): void {
  if (!isInsideBoard(x, y, size)) {
    throw new RangeError(`Coordinate (${x}, ${y}) is out of bounds for board size ${size}`)
  }
  board[y * size + x] = stone
}

function isWinningCount(count: number, stone: Stone, rule: RuleType): boolean {
  if (count < 5) {
    return false
  }
  if (rule === 'freestyle') {
    return true
  }
  if (rule === 'standard') {
    return count === 5
  }
  // Renju: Black wins only with exact 5; White wins with 5 or more.
  return stone === BLACK ? count === 5 : count >= 5
}

export function checkWinAt(
  board: readonly Stone[],
  x: number,
  y: number,
  rule: RuleType = 'freestyle',
  size: number = BOARD_SIZE,
): Coord[] | null {
  if (!isInsideBoard(x, y, size)) {
    return null
  }
  const stone = getStone(board, x, y, size)
  if (stone === EMPTY) {
    return null
  }

  for (const [dx, dy] of DIRECTIONS) {
    const line: Coord[] = [{ x, y }]

    let nx = x - dx
    let ny = y - dy
    while (isInsideBoard(nx, ny, size) && getStone(board, nx, ny, size) === stone) {
      line.unshift({ x: nx, y: ny })
      nx -= dx
      ny -= dy
    }

    nx = x + dx
    ny = y + dy
    while (isInsideBoard(nx, ny, size) && getStone(board, nx, ny, size) === stone) {
      line.push({ x: nx, y: ny })
      nx += dx
      ny += dy
    }

    if (isWinningCount(line.length, stone, rule)) {
      return line
    }
  }

  return null
}

export function isBoardFull(board: readonly Stone[]): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] === EMPTY) {
      return false
    }
  }
  return true
}
