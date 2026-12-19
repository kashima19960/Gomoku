import { describe, expect, it } from 'vitest'
import {
  BLACK,
  BOARD_SIZE,
  EMPTY,
  WHITE,
  checkWinAt,
  createEmptyBoard,
  getStone,
  isBoardFull,
  isInsideBoard,
  setStone,
} from '../src/index'

describe('board helpers', () => {
  it('creates an empty 15x15 board by default', () => {
    const board = createEmptyBoard()
    expect(board).toHaveLength(BOARD_SIZE * BOARD_SIZE)
    expect(board.every((cell) => cell === EMPTY)).toBe(true)
    expect(isBoardFull(board)).toBe(false)
  })

  it('validates board coordinates and rejects out-of-bounds writes', () => {
    const board = createEmptyBoard(5)
    expect(isInsideBoard(0, 0, 5)).toBe(true)
    expect(isInsideBoard(4, 4, 5)).toBe(true)
    expect(isInsideBoard(-1, 0, 5)).toBe(false)
    expect(isInsideBoard(5, 0, 5)).toBe(false)
    expect(isInsideBoard(1.5, 2, 5)).toBe(false)

    setStone(board, 2, 3, BLACK, 5)
    expect(getStone(board, 2, 3, 5)).toBe(BLACK)
    expect(getStone(board, 9, 9, 5)).toBe(EMPTY)
    expect(() => setStone(board, 5, 0, WHITE, 5)).toThrow(RangeError)
  })

  it('detects horizontal, vertical, diagonal, and anti-diagonal five-in-a-row', () => {
    const cases: Array<Array<[number, number]>> = [
      [
        [2, 5],
        [3, 5],
        [4, 5],
        [5, 5],
        [6, 5],
      ],
      [
        [7, 1],
        [7, 2],
        [7, 3],
        [7, 4],
        [7, 5],
      ],
      [
        [3, 3],
        [4, 4],
        [5, 5],
        [6, 6],
        [7, 7],
      ],
      [
        [9, 2],
        [8, 3],
        [7, 4],
        [6, 5],
        [5, 6],
      ],
    ]

    for (const coords of cases) {
      const board = createEmptyBoard()
      for (const [x, y] of coords) {
        setStone(board, x, y, BLACK)
      }
      const mid = coords[2]
      expect(mid).toBeDefined()
      if (!mid) continue
      const line = checkWinAt(board, mid[0], mid[1], 'freestyle')
      expect(line).toHaveLength(5)
    }
  })

  it('handles overline rules for freestyle, standard, and renju', () => {
    const blackBoard = createEmptyBoard()
    const whiteBoard = createEmptyBoard()
    for (let x = 2; x <= 7; x++) {
      setStone(blackBoard, x, 7, BLACK)
      setStone(whiteBoard, x, 7, WHITE)
    }

    expect(checkWinAt(blackBoard, 5, 7, 'freestyle')).toHaveLength(6)
    expect(checkWinAt(blackBoard, 5, 7, 'standard')).toBeNull()
    expect(checkWinAt(blackBoard, 5, 7, 'renju')).toBeNull()

    expect(checkWinAt(whiteBoard, 5, 7, 'freestyle')).toHaveLength(6)
    expect(checkWinAt(whiteBoard, 5, 7, 'standard')).toBeNull()
    expect(checkWinAt(whiteBoard, 5, 7, 'renju')).toHaveLength(6)
  })
})
