import {
  type Coord,
  DEFAULT_BOARD_SIZE,
  type ForbiddenReason,
  type PlayerColor,
  type RuleType,
  STONE,
  type Stone,
} from "./types";

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], // horizontal
  [0, 1], // vertical
  [1, 1], // main diagonal
  [1, -1], // anti-diagonal
];

export function createEmptyBoard(size: number = DEFAULT_BOARD_SIZE): Stone[] {
  return new Array<Stone>(size * size).fill(STONE.EMPTY);
}

export function cloneBoard(board: ReadonlyArray<Stone>): Stone[] {
  return [...board];
}

export function isInBounds(x: number, y: number, size: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < size && y >= 0 && y < size;
}

export function indexOfCoord(x: number, y: number, size: number): number {
  return y * size + x;
}

export function getStone(board: ReadonlyArray<Stone>, size: number, x: number, y: number): Stone {
  if (!isInBounds(x, y, size)) {
    return STONE.EMPTY;
  }
  return board[indexOfCoord(x, y, size)] ?? STONE.EMPTY;
}

export function setStone(board: Stone[], size: number, x: number, y: number, stone: Stone): void {
  if (!isInBounds(x, y, size)) {
    throw new RangeError(`Coordinate (${x}, ${y}) is outside ${size}x${size} board`);
  }
  board[indexOfCoord(x, y, size)] = stone;
}

export function opponentOf(color: PlayerColor): PlayerColor {
  return color === STONE.BLACK ? STONE.WHITE : STONE.BLACK;
}

export function formatCoordLabel(coord: Coord, size: number = DEFAULT_BOARD_SIZE): string {
  const col = String.fromCharCode(65 + coord.x);
  const row = size - coord.y;
  return `${col}${row}`;
}

function collectLine(
  board: ReadonlyArray<Stone>,
  size: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: PlayerColor,
): Coord[] {
  const line: Coord[] = [{ x, y }];

  let cx = x - dx;
  let cy = y - dy;
  while (isInBounds(cx, cy, size) && getStone(board, size, cx, cy) === color) {
    line.unshift({ x: cx, y: cy });
    cx -= dx;
    cy -= dy;
  }

  cx = x + dx;
  cy = y + dy;
  while (isInBounds(cx, cy, size) && getStone(board, size, cx, cy) === color) {
    line.push({ x: cx, y: cy });
    cx += dx;
    cy += dy;
  }

  return line;
}

/**
 * Checks whether the stone at `coord` forms a winning line under `rule`.
 */
export function checkWinAt(
  board: ReadonlyArray<Stone>,
  size: number,
  coord: Coord,
  rule: RuleType,
): Coord[] | null {
  const stone = getStone(board, size, coord.x, coord.y);
  if (stone === STONE.EMPTY) {
    return null;
  }

  const exactFiveOnly = rule === "standard" || (rule === "renju" && stone === STONE.BLACK);

  for (const [dx, dy] of DIRECTIONS) {
    const line = collectLine(board, size, coord.x, coord.y, dx, dy, stone);
    if (exactFiveOnly ? line.length === 5 : line.length >= 5) {
      return line;
    }
  }

  return null;
}

function hasExactFiveAt(
  board: ReadonlyArray<Stone>,
  size: number,
  x: number,
  y: number,
  color: PlayerColor,
): boolean {
  for (const [dx, dy] of DIRECTIONS) {
    if (collectLine(board, size, x, y, dx, dy, color).length === 5) {
      return true;
    }
  }
  return false;
}

function hasOverlineAt(
  board: ReadonlyArray<Stone>,
  size: number,
  x: number,
  y: number,
  color: PlayerColor,
): boolean {
  for (const [dx, dy] of DIRECTIONS) {
    if (collectLine(board, size, x, y, dx, dy, color).length >= 6) {
      return true;
    }
  }
  return false;
}

function getLineFourCountInDirection(
  board: Stone[],
  size: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
): number {
  const winningPoints: Coord[] = [];

  for (let offset = -4; offset <= 4; offset++) {
    if (offset === 0) continue;
    const tx = x + dx * offset;
    const ty = y + dy * offset;
    if (!isInBounds(tx, ty, size) || getStone(board, size, tx, ty) !== STONE.EMPTY) {
      continue;
    }
    setStone(board, size, tx, ty, STONE.BLACK);
    const len = collectLine(board, size, tx, ty, dx, dy, STONE.BLACK).length;
    setStone(board, size, tx, ty, STONE.EMPTY);
    if (len === 5) {
      winningPoints.push({ x: tx, y: ty });
    }
  }

  if (winningPoints.length === 0) {
    return 0;
  }

  // If there are two winning points separated by 5 steps along the same straight four (e.g., _BBBB_),
  // that is a single open four, NOT two separate fours.
  if (winningPoints.length === 2) {
    const first = winningPoints[0];
    const second = winningPoints[1];
    if (first && second) {
      const dist = Math.max(Math.abs(second.x - first.x), Math.abs(second.y - first.y));
      if (dist === 5) {
        return 1;
      }
    }
  }

  // Distinct broken fours on the same line (e.g., B_BBB_B) count as 2 fours.
  return winningPoints.length >= 2 ? 2 : 1;
}

function isStraightOpenFourInDirection(
  board: Stone[],
  size: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const line = collectLine(board, size, x, y, dx, dy, STONE.BLACK);
  if (line.length !== 4) {
    return false;
  }
  const head = line[0];
  const tail = line[line.length - 1];
  if (!head || !tail) {
    return false;
  }
  const beforeX = head.x - dx;
  const beforeY = head.y - dy;
  const afterX = tail.x + dx;
  const afterY = tail.y + dy;

  if (
    !isInBounds(beforeX, beforeY, size) ||
    !isInBounds(afterX, afterY, size) ||
    getStone(board, size, beforeX, beforeY) !== STONE.EMPTY ||
    getStone(board, size, afterX, afterY) !== STONE.EMPTY
  ) {
    return false;
  }

  // Verify neither endpoint would create an overline (>= 6)
  const beforeBeforeX = beforeX - dx;
  const beforeBeforeY = beforeY - dy;
  const afterAfterX = afterX + dx;
  const afterAfterY = afterY + dy;

  const overlineBefore =
    isInBounds(beforeBeforeX, beforeBeforeY, size) &&
    getStone(board, size, beforeBeforeX, beforeBeforeY) === STONE.BLACK;
  const overlineAfter =
    isInBounds(afterAfterX, afterAfterY, size) &&
    getStone(board, size, afterAfterX, afterAfterY) === STONE.BLACK;

  return !overlineBefore && !overlineAfter;
}

function isOpenThreeInDirection(
  board: Stone[],
  size: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  depth: number,
): boolean {
  // An open three along (dx, dy) must have at least one empty point on that line
  // where playing Black creates a straight open four without being forbidden.
  for (let offset = -3; offset <= 3; offset++) {
    if (offset === 0) continue;
    const tx = x + dx * offset;
    const ty = y + dy * offset;
    if (!isInBounds(tx, ty, size) || getStone(board, size, tx, ty) !== STONE.EMPTY) {
      continue;
    }

    // Only consider points that become part of a straight open four containing (x, y)
    setStone(board, size, tx, ty, STONE.BLACK);
    const formsOpenFour = isStraightOpenFourInDirection(board, size, x, y, dx, dy);
    setStone(board, size, tx, ty, STONE.EMPTY);

    if (formsOpenFour) {
      // Ensure this completing move itself isn't a forbidden move for Black
      if (depth > 0 && checkRenjuForbiddenInternal(board, size, { x: tx, y: ty }, depth - 1)) {
        continue;
      }
      return true;
    }
  }
  return false;
}

function checkRenjuForbiddenInternal(
  sourceBoard: ReadonlyArray<Stone>,
  size: number,
  coord: Coord,
  depth: number,
): ForbiddenReason | null {
  if (!isInBounds(coord.x, coord.y, size)) {
    return null;
  }
  if (getStone(sourceBoard, size, coord.x, coord.y) !== STONE.EMPTY) {
    return null;
  }

  const board = cloneBoard(sourceBoard);
  setStone(board, size, coord.x, coord.y, STONE.BLACK);

  // Exact 5 in a row ALWAYS wins for Black, overriding forbidden checks
  if (hasExactFiveAt(board, size, coord.x, coord.y, STONE.BLACK)) {
    return null;
  }

  // Overline (>= 6)
  if (hasOverlineAt(board, size, coord.x, coord.y, STONE.BLACK)) {
    return "overline";
  }

  // Double-four
  let totalFours = 0;
  for (const [dx, dy] of DIRECTIONS) {
    totalFours += getLineFourCountInDirection(board, size, coord.x, coord.y, dx, dy);
    if (totalFours >= 2) {
      return "double-four";
    }
  }

  // Double-three
  let openThrees = 0;
  for (const [dx, dy] of DIRECTIONS) {
    if (isOpenThreeInDirection(board, size, coord.x, coord.y, dx, dy, depth)) {
      openThrees += 1;
      if (openThrees >= 2) {
        return "double-three";
      }
    }
  }

  return null;
}

/**
 * Checks whether placing a Black stone at `coord` is a forbidden move under Renju rules.
 */
export function checkRenjuForbidden(
  board: ReadonlyArray<Stone>,
  size: number,
  coord: Coord,
): ForbiddenReason | null {
  return checkRenjuForbiddenInternal(board, size, coord, 2);
}

export function isBoardFull(board: ReadonlyArray<Stone>): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] === STONE.EMPTY) {
      return false;
    }
  }
  return true;
}
