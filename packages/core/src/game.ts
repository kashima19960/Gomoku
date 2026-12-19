import {
  checkWinAt,
  createEmptyBoard,
  getStone,
  isBoardFull,
  isInsideBoard,
  setStone,
} from './board'
import {
  BLACK,
  BOARD_SIZE,
  type Coord,
  EMPTY,
  type GameSnapshot,
  type GameStatus,
  type Move,
  type PlayerStone,
  type RuleType,
  type Stone,
  WHITE,
  oppositeStone,
} from './types'

export interface GomokuGameOptions {
  size?: number
  rule?: RuleType
}

export interface PlaceStoneResult {
  ok: boolean
  reason?: 'game_over' | 'out_of_bounds' | 'occupied'
  move?: Move
  snapshot: GameSnapshot
}

export class GomokuGame {
  private readonly size: number
  private rule: RuleType
  private board: Stone[]
  private currentTurn: PlayerStone
  private status: GameStatus
  private moves: Move[]
  private winLine: Coord[] | null

  constructor(options: GomokuGameOptions = {}) {
    this.size = options.size ?? BOARD_SIZE
    this.rule = options.rule ?? 'freestyle'
    this.board = createEmptyBoard(this.size)
    this.currentTurn = BLACK
    this.status = 'playing'
    this.moves = []
    this.winLine = null
  }

  placeStone(x: number, y: number): PlaceStoneResult {
    if (this.status !== 'playing') {
      return { ok: false, reason: 'game_over', snapshot: this.getSnapshot() }
    }
    if (!isInsideBoard(x, y, this.size)) {
      return { ok: false, reason: 'out_of_bounds', snapshot: this.getSnapshot() }
    }
    if (getStone(this.board, x, y, this.size) !== EMPTY) {
      return { ok: false, reason: 'occupied', snapshot: this.getSnapshot() }
    }

    const stone = this.currentTurn
    setStone(this.board, x, y, stone, this.size)

    const move: Move = {
      x,
      y,
      stone,
      step: this.moves.length + 1,
    }
    this.moves.push(move)

    const winLine = checkWinAt(this.board, x, y, this.rule, this.size)
    if (winLine) {
      this.winLine = winLine
      this.status = stone === BLACK ? 'black_win' : 'white_win'
    } else if (isBoardFull(this.board)) {
      this.status = 'draw'
    } else {
      this.currentTurn = oppositeStone(stone)
    }

    return { ok: true, move, snapshot: this.getSnapshot() }
  }

  undo(steps = 1): Move[] {
    if (steps <= 0 || this.moves.length === 0) {
      return []
    }

    const count = Math.min(steps, this.moves.length)
    const removed: Move[] = []

    for (let i = 0; i < count; i++) {
      const last = this.moves.pop()
      if (!last) {
        break
      }
      setStone(this.board, last.x, last.y, EMPTY, this.size)
      removed.push(last)
    }

    this.winLine = null
    this.status = 'playing'
    const previousMove = this.moves[this.moves.length - 1]
    this.currentTurn = previousMove ? oppositeStone(previousMove.stone) : BLACK

    return removed
  }

  resign(player: PlayerStone = this.currentTurn): GameSnapshot {
    if (this.status === 'playing') {
      this.status = player === BLACK ? 'white_win' : 'black_win'
    }
    return this.getSnapshot()
  }

  reset(rule?: RuleType): GameSnapshot {
    if (rule) {
      this.rule = rule
    }
    this.board = createEmptyBoard(this.size)
    this.currentTurn = BLACK
    this.status = 'playing'
    this.moves = []
    this.winLine = null
    return this.getSnapshot()
  }

  getSnapshot(): GameSnapshot {
    const lastMove = this.moves[this.moves.length - 1] ?? null
    return {
      size: this.size,
      board: [...this.board],
      currentTurn: this.currentTurn,
      status: this.status,
      rule: this.rule,
      moves: this.moves.map((m) => ({ ...m })),
      winLine: this.winLine ? this.winLine.map((c) => ({ ...c })) : null,
      lastMove: lastMove ? { ...lastMove } : null,
    }
  }

  exportMoves(): Move[] {
    return this.moves.map((m) => ({ ...m }))
  }

  static fromMoves(
    moves: readonly Pick<Move, 'x' | 'y'>[],
    options: GomokuGameOptions = {},
  ): GomokuGame {
    const game = new GomokuGame(options)
    for (const move of moves) {
      const result = game.placeStone(move.x, move.y)
      if (!result.ok) {
        throw new Error(
          `Failed to replay move (${move.x}, ${move.y}): ${result.reason ?? 'unknown'}`,
        )
      }
    }
    return game
  }
}

export { WHITE }
