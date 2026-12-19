import { describe, expect, it } from "vitest";
import {
  STONE,
  checkRenjuForbidden,
  checkWinAt,
  createEmptyBoard,
  formatCoordLabel,
  getStone,
  isInBounds,
  opponentOf,
  setStone,
} from "../src";

describe("@gomoku/core board utilities", () => {
  it("validates coordinates, labels, and opponent colors", () => {
    expect(isInBounds(0, 0, 15)).toBe(true);
    expect(isInBounds(14, 14, 15)).toBe(true);
    expect(isInBounds(-1, 0, 15)).toBe(false);
    expect(isInBounds(15, 0, 15)).toBe(false);
    expect(isInBounds(1.5, 2, 15)).toBe(false);

    expect(formatCoordLabel({ x: 7, y: 7 }, 15)).toBe("H8");
    expect(formatCoordLabel({ x: 0, y: 0 }, 15)).toBe("A15");
    expect(formatCoordLabel({ x: 14, y: 14 }, 15)).toBe("O1");

    expect(opponentOf(STONE.BLACK)).toBe(STONE.WHITE);
    expect(opponentOf(STONE.WHITE)).toBe(STONE.BLACK);
  });

  it("detects five in a row in all four directions", () => {
    const directions: Array<{ name: string; coords: Array<[number, number]> }> = [
      {
        name: "horizontal",
        coords: [
          [3, 7],
          [4, 7],
          [5, 7],
          [6, 7],
          [7, 7],
        ],
      },
      {
        name: "vertical",
        coords: [
          [7, 2],
          [7, 3],
          [7, 4],
          [7, 5],
          [7, 6],
        ],
      },
      {
        name: "main diagonal",
        coords: [
          [2, 2],
          [3, 3],
          [4, 4],
          [5, 5],
          [6, 6],
        ],
      },
      {
        name: "anti-diagonal",
        coords: [
          [10, 4],
          [9, 5],
          [8, 6],
          [7, 7],
          [6, 8],
        ],
      },
    ];

    for (const dir of directions) {
      const board = createEmptyBoard(15);
      for (const [x, y] of dir.coords) {
        setStone(board, 15, x, y, STONE.BLACK);
      }
      const last = dir.coords[dir.coords.length - 1];
      expect(last).toBeDefined();
      if (!last) continue;
      const winLine = checkWinAt(board, 15, { x: last[0], y: last[1] }, "freestyle");
      expect(winLine, `expected win for ${dir.name}`).not.toBeNull();
      expect(winLine).toHaveLength(5);
    }
  });

  it("handles overline differences across freestyle, standard, and renju rules", () => {
    const board = createEmptyBoard(15);
    for (let x = 2; x <= 7; x++) {
      setStone(board, 15, x, 7, STONE.BLACK);
    }

    expect(checkWinAt(board, 15, { x: 5, y: 7 }, "freestyle")?.length).toBe(6);
    expect(checkWinAt(board, 15, { x: 5, y: 7 }, "standard")).toBeNull();
    expect(checkWinAt(board, 15, { x: 5, y: 7 }, "renju")).toBeNull();

    // White overline still wins under renju
    const whiteBoard = createEmptyBoard(15);
    for (let x = 2; x <= 7; x++) {
      setStone(whiteBoard, 15, x, 7, STONE.WHITE);
    }
    expect(checkWinAt(whiteBoard, 15, { x: 5, y: 7 }, "renju")?.length).toBe(6);
  });

  it("detects Renju forbidden moves: overline, double-four, and double-three", () => {
    // 1. Overline: BBB_BB -> playing at (5,7) creates 6 in a row
    const overlineBoard = createEmptyBoard(15);
    for (const x of [2, 3, 4, 6, 7]) {
      setStone(overlineBoard, 15, x, 7, STONE.BLACK);
    }
    expect(checkRenjuForbidden(overlineBoard, 15, { x: 5, y: 7 })).toBe("overline");

    // 2. Double-four: horizontal 3 + vertical 3 intersecting at (7,7)
    const doubleFourBoard = createEmptyBoard(15);
    for (const x of [4, 5, 6]) setStone(doubleFourBoard, 15, x, 7, STONE.BLACK);
    for (const y of [4, 5, 6]) setStone(doubleFourBoard, 15, 7, y, STONE.BLACK);
    expect(checkRenjuForbidden(doubleFourBoard, 15, { x: 7, y: 7 })).toBe("double-four");

    // 3. Double-three: two open twos intersecting at (7,7)
    const doubleThreeBoard = createEmptyBoard(15);
    setStone(doubleThreeBoard, 15, 5, 7, STONE.BLACK);
    setStone(doubleThreeBoard, 15, 6, 7, STONE.BLACK);
    setStone(doubleThreeBoard, 15, 7, 5, STONE.BLACK);
    setStone(doubleThreeBoard, 15, 7, 6, STONE.BLACK);
    expect(checkRenjuForbidden(doubleThreeBoard, 15, { x: 7, y: 7 })).toBe("double-three");

    // 4. Exact five overrides forbidden (e.g. exact 5 + open four at same point is legal!)
    const exactFiveBoard = createEmptyBoard(15);
    for (const x of [3, 4, 5, 6]) setStone(exactFiveBoard, 15, x, 7, STONE.BLACK);
    for (const y of [4, 5, 6]) setStone(exactFiveBoard, 15, 7, y, STONE.BLACK);
    expect(checkRenjuForbidden(exactFiveBoard, 15, { x: 7, y: 7 })).toBeNull();
    expect(getStone(exactFiveBoard, 15, 7, 7)).toBe(STONE.EMPTY);
  });
});
