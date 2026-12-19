import { describe, expect, it } from "vitest";
import { GomokuGame, STONE } from "../src";

describe("@gomoku/core GomokuGame state machine", () => {
  it("plays a complete game to victory and blocks further moves", () => {
    const game = new GomokuGame({ rule: "freestyle" });

    // Alternating moves: Black builds horizontal line on y=7, White plays on y=8
    const sequence: Array<[number, number]> = [
      [3, 7],
      [3, 8],
      [4, 7],
      [4, 8],
      [5, 7],
      [5, 8],
      [6, 7],
      [6, 8],
      [7, 7], // Black wins!
    ];

    for (const [x, y] of sequence) {
      const res = game.play(x, y);
      expect(res.ok).toBe(true);
    }

    const snap = game.getSnapshot();
    expect(snap.status).toBe("black_win");
    expect(snap.winner).toBe(STONE.BLACK);
    expect(snap.endReason).toBe("five_in_a_row");
    expect(snap.winLine).toHaveLength(5);
    expect(snap.history).toHaveLength(9);

    // Further move rejected
    const afterWin = game.play(0, 0);
    expect(afterWin.ok).toBe(false);
    if (!afterWin.ok) {
      expect(afterWin.code).toBe("game_over");
    }
  });

  it("rejects out-of-bounds and occupied positions", () => {
    const game = new GomokuGame();
    const oob = game.play(-1, 5);
    expect(oob.ok).toBe(false);
    if (!oob.ok) expect(oob.code).toBe("out_of_bounds");

    expect(game.play(7, 7).ok).toBe(true);
    const dup = game.play(7, 7);
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.code).toBe("occupied");
  });

  it("supports undo (single and multi-step), resign, and reset", () => {
    const game = new GomokuGame();
    game.play(7, 7); // Black
    game.play(7, 8); // White
    game.play(8, 7); // Black

    // Undo 2 moves -> back to White's turn after (7,7)
    const afterUndo = game.undo(2);
    expect(afterUndo.history).toHaveLength(1);
    expect(afterUndo.currentTurn).toBe(STONE.WHITE);
    expect(afterUndo.lastMove).toEqual({ x: 7, y: 7, color: STONE.BLACK, moveNumber: 1 });

    // Resign by White -> Black wins
    const afterResign = game.resign(STONE.WHITE);
    expect(afterResign.status).toBe("black_win");
    expect(afterResign.winner).toBe(STONE.BLACK);
    expect(afterResign.endReason).toBe("resign");

    // Reset with new rule
    const afterReset = game.reset({ rule: "renju" });
    expect(afterReset.status).toBe("playing");
    expect(afterReset.rule).toBe("renju");
    expect(afterReset.history).toHaveLength(0);
    expect(afterReset.currentTurn).toBe(STONE.BLACK);
  });

  it("blocks forbidden Black moves under renju rule and lists them", () => {
    const game = new GomokuGame({ rule: "renju" });
    // Build double-three intersection at (7,7)
    game.play(5, 7); // B
    game.play(0, 0); // W
    game.play(6, 7); // B
    game.play(0, 1); // W
    game.play(7, 5); // B
    game.play(0, 2); // W
    game.play(7, 6); // B
    game.play(0, 3); // W

    const forbiddenList = game.getForbiddenMoves();
    expect(forbiddenList.some((item) => item.coord.x === 7 && item.coord.y === 7)).toBe(true);

    const forbiddenAttempt = game.play(7, 7);
    expect(forbiddenAttempt.ok).toBe(false);
    if (!forbiddenAttempt.ok) {
      expect(forbiddenAttempt.code).toBe("forbidden");
      expect(forbiddenAttempt.forbiddenReason).toBe("double-three");
    }
  });

  it("detects a draw when a small board fills without 5 in a row", () => {
    const game = new GomokuGame({ boardSize: 3, rule: "freestyle" });
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        expect(game.play(x, y).ok).toBe(true);
      }
    }
    const snap = game.getSnapshot();
    expect(snap.status).toBe("draw");
    expect(snap.endReason).toBe("draw");
    expect(snap.winner).toBeNull();
  });
});
