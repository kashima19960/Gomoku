export const DEFAULT_BOARD_SIZE = 15;

export const STONE = {
  EMPTY: 0,
  BLACK: 1,
  WHITE: 2,
} as const;

export type Stone = (typeof STONE)[keyof typeof STONE];
export type PlayerColor = typeof STONE.BLACK | typeof STONE.WHITE;

/**
 * Gomoku rule variants supported by both core rules and Rapfi:
 * - freestyle: 5 or more in a row wins for both colors.
 * - standard: exact 5 in a row wins (overline >= 6 does not win).
 * - renju: Black has forbidden moves (overline, double-four, double-three); White wins on >= 5.
 */
export type RuleType = "freestyle" | "standard" | "renju";

export type GameMode = "pvp" | "pve";

export interface Coord {
  /** Column index (0 .. boardSize - 1), left to right */
  x: number;
  /** Row index (0 .. boardSize - 1), top to bottom */
  y: number;
}

export interface Move extends Coord {
  color: PlayerColor;
  moveNumber: number;
}

export type ForbiddenReason = "overline" | "double-four" | "double-three";

export type GameStatus = "playing" | "black_win" | "white_win" | "draw";

export type EndReason = "five_in_a_row" | "resign" | "draw" | null;

export interface GameSnapshot {
  boardSize: number;
  rule: RuleType;
  /** Flat row-major board array of length boardSize * boardSize */
  board: ReadonlyArray<Stone>;
  currentTurn: PlayerColor;
  status: GameStatus;
  winner: PlayerColor | null;
  endReason: EndReason;
  winLine: ReadonlyArray<Coord>;
  history: ReadonlyArray<Move>;
  lastMove: Move | null;
}

export type PlayResult =
  | { ok: true; move: Move; snapshot: GameSnapshot }
  | {
      ok: false;
      code: "game_over" | "out_of_bounds" | "occupied" | "forbidden";
      message: string;
      forbiddenReason?: ForbiddenReason;
    };
