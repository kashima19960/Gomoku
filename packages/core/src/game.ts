import {
  checkRenjuForbidden,
  checkWinAt,
  cloneBoard,
  createEmptyBoard,
  getStone,
  isBoardFull,
  isInBounds,
  opponentOf,
  setStone,
} from "./board";
import {
  type Coord,
  DEFAULT_BOARD_SIZE,
  type EndReason,
  type ForbiddenReason,
  type GameSnapshot,
  type GameStatus,
  type Move,
  type PlayResult,
  type PlayerColor,
  type RuleType,
  STONE,
  type Stone,
} from "./types";

export interface GomokuGameOptions {
  boardSize?: number;
  rule?: RuleType;
}

export class GomokuGame {
  private boardSize: number;
  private rule: RuleType;
  private board: Stone[];
  private currentTurn: PlayerColor;
  private status: GameStatus;
  private winner: PlayerColor | null;
  private endReason: EndReason;
  private winLine: Coord[];
  private history: Move[];

  constructor(options: GomokuGameOptions = {}) {
    this.boardSize = options.boardSize ?? DEFAULT_BOARD_SIZE;
    this.rule = options.rule ?? "freestyle";
    this.board = createEmptyBoard(this.boardSize);
    this.currentTurn = STONE.BLACK;
    this.status = "playing";
    this.winner = null;
    this.endReason = null;
    this.winLine = [];
    this.history = [];
  }

  public getSnapshot(): GameSnapshot {
    return {
      boardSize: this.boardSize,
      rule: this.rule,
      board: cloneBoard(this.board),
      currentTurn: this.currentTurn,
      status: this.status,
      winner: this.winner,
      endReason: this.endReason,
      winLine: this.winLine.map((coord) => ({ ...coord })),
      history: this.history.map((move) => ({ ...move })),
      lastMove:
        this.history.length > 0 ? { ...(this.history[this.history.length - 1] as Move) } : null,
    };
  }

  public play(x: number, y: number): PlayResult {
    if (this.status !== "playing") {
      return {
        ok: false,
        code: "game_over",
        message: "Game is already over.",
      };
    }

    if (!isInBounds(x, y, this.boardSize)) {
      return {
        ok: false,
        code: "out_of_bounds",
        message: `Coordinate (${x}, ${y}) is out of bounds.`,
      };
    }

    if (getStone(this.board, this.boardSize, x, y) !== STONE.EMPTY) {
      return {
        ok: false,
        code: "occupied",
        message: `Position (${x}, ${y}) is already occupied.`,
      };
    }

    if (this.rule === "renju" && this.currentTurn === STONE.BLACK) {
      const forbiddenReason = checkRenjuForbidden(this.board, this.boardSize, { x, y });
      if (forbiddenReason) {
        return {
          ok: false,
          code: "forbidden",
          message: `Forbidden move for Black: ${forbiddenReason}`,
          forbiddenReason,
        };
      }
    }

    const color = this.currentTurn;
    setStone(this.board, this.boardSize, x, y, color);

    const move: Move = {
      x,
      y,
      color,
      moveNumber: this.history.length + 1,
    };
    this.history.push(move);

    const winLine = checkWinAt(this.board, this.boardSize, { x, y }, this.rule);
    if (winLine) {
      this.status = color === STONE.BLACK ? "black_win" : "white_win";
      this.winner = color;
      this.endReason = "five_in_a_row";
      this.winLine = winLine;
    } else if (isBoardFull(this.board)) {
      this.status = "draw";
      this.winner = null;
      this.endReason = "draw";
      this.winLine = [];
    } else {
      this.currentTurn = opponentOf(color);
    }

    return {
      ok: true,
      move,
      snapshot: this.getSnapshot(),
    };
  }

  public undo(steps = 1): GameSnapshot {
    const count = Math.min(Math.max(0, Math.floor(steps)), this.history.length);
    if (count === 0) {
      return this.getSnapshot();
    }

    for (let i = 0; i < count; i++) {
      const popped = this.history.pop();
      if (popped) {
        setStone(this.board, this.boardSize, popped.x, popped.y, STONE.EMPTY);
      }
    }

    this.status = "playing";
    this.winner = null;
    this.endReason = null;
    this.winLine = [];
    const last = this.history[this.history.length - 1];
    this.currentTurn = last ? opponentOf(last.color) : STONE.BLACK;

    return this.getSnapshot();
  }

  public resign(color: PlayerColor = this.currentTurn): GameSnapshot {
    if (this.status !== "playing") {
      return this.getSnapshot();
    }
    const winner = opponentOf(color);
    this.winner = winner;
    this.status = winner === STONE.BLACK ? "black_win" : "white_win";
    this.endReason = "resign";
    this.winLine = [];
    return this.getSnapshot();
  }

  public reset(options: GomokuGameOptions = {}): GameSnapshot {
    this.boardSize = options.boardSize ?? this.boardSize;
    this.rule = options.rule ?? this.rule;
    this.board = createEmptyBoard(this.boardSize);
    this.currentTurn = STONE.BLACK;
    this.status = "playing";
    this.winner = null;
    this.endReason = null;
    this.winLine = [];
    this.history = [];
    return this.getSnapshot();
  }

  public getForbiddenMoves(): Array<{ coord: Coord; reason: ForbiddenReason }> {
    if (this.rule !== "renju" || this.status !== "playing" || this.currentTurn !== STONE.BLACK) {
      return [];
    }

    const forbidden: Array<{ coord: Coord; reason: ForbiddenReason }> = [];
    for (let y = 0; y < this.boardSize; y++) {
      for (let x = 0; x < this.boardSize; x++) {
        if (getStone(this.board, this.boardSize, x, y) !== STONE.EMPTY) {
          continue;
        }
        const reason = checkRenjuForbidden(this.board, this.boardSize, { x, y });
        if (reason) {
          forbidden.push({ coord: { x, y }, reason });
        }
      }
    }
    return forbidden;
  }
}
