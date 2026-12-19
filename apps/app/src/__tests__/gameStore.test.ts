import { STONE } from "@gomoku/core";
import type { EngineStatus, IGomokuEngine, ThinkRequest, ThinkResult } from "@gomoku/engine";
import { describe, expect, it, vi } from "vitest";
import { createGameStore } from "../stores/useGameStore";

function createFakeEngine(
  moves: Array<{ x: number; y: number }>,
  receivedRequests?: ThinkRequest[],
): IGomokuEngine {
  let idx = 0;
  let ready = false;
  return {
    async init() {
      ready = true;
    },
    getStatus(): EngineStatus {
      return {
        ready,
        thinking: false,
        backend: "rapfi-wasm-single",
        loadingProgress: ready ? 1 : 0,
        error: null,
      };
    },
    async think(req: ThinkRequest): Promise<ThinkResult> {
      receivedRequests?.push(req);
      const move = moves[idx++] ?? { x: 0, y: 0 };
      return {
        move,
        info: { depth: 6, winRate: 0.55 },
        elapsedMs: 42,
      };
    },
    stop: vi.fn(),
    dispose: vi.fn(),
  };
}

describe("@gomoku/app game store", () => {
  it("runs a local PvP match to victory and supports undo", async () => {
    const store = createGameStore(createFakeEngine([]));
    await store.getState().newGame({ mode: "pvp", rule: "freestyle" });

    // Alternating Black (y=7) and White (y=8)
    await store.getState().playAt(3, 7);
    await store.getState().playAt(3, 8);
    await store.getState().playAt(4, 7);
    await store.getState().playAt(4, 8);
    await store.getState().playAt(5, 7);
    await store.getState().playAt(5, 8);
    await store.getState().playAt(6, 7);
    await store.getState().playAt(6, 8);
    await store.getState().playAt(7, 7);

    expect(store.getState().snapshot.status).toBe("black_win");
    expect(store.getState().snapshot.winLine).toHaveLength(5);

    // Undo in PvP reverts 1 move and resumes play
    store.getState().undo();
    expect(store.getState().snapshot.status).toBe("playing");
    expect(store.getState().snapshot.history).toHaveLength(8);
  });

  it("runs PvE flow with AI reply and 2-ply undo", async () => {
    const fake = createFakeEngine([
      { x: 8, y: 7 },
      { x: 8, y: 8 },
    ]);
    const store = createGameStore(fake);
    await store.getState().initEngine();
    await store.getState().newGame({ mode: "pve", humanColor: STONE.BLACK });

    await store.getState().playAt(7, 7);

    const state = store.getState();
    expect(state.snapshot.history).toHaveLength(2);
    expect(state.snapshot.history[0]).toMatchObject({ x: 7, y: 7, color: STONE.BLACK });
    expect(state.snapshot.history[1]).toMatchObject({ x: 8, y: 7, color: STONE.WHITE });
    expect(state.aiLastElapsedMs).toBe(42);
    expect(state.aiInfo.depth).toBe(6);

    // Undo in PvE reverts both AI + Human moves
    store.getState().undo();
    expect(store.getState().snapshot.history).toHaveLength(0);
    expect(store.getState().snapshot.currentTurn).toBe(STONE.BLACK);
  });

  it("triggers AI opening move immediately when player selects White", async () => {
    const fake = createFakeEngine([{ x: 7, y: 7 }]);
    const store = createGameStore(fake);
    await store.getState().initEngine();

    await store.getState().newGame({ mode: "pve", humanColor: STONE.WHITE });

    const state = store.getState();
    expect(state.snapshot.history).toHaveLength(1);
    expect(state.snapshot.history[0]).toMatchObject({ x: 7, y: 7, color: STONE.BLACK });
    expect(state.snapshot.currentTurn).toBe(STONE.WHITE);
  });

  it("switches light, dark, and system themes cleanly", () => {
    const store = createGameStore(createFakeEngine([]));
    store.getState().setThemePreference("dark");
    expect(store.getState().resolvedTheme).toBe("dark");

    store.getState().setThemePreference("light");
    expect(store.getState().resolvedTheme).toBe("light");

    store.getState().setThemePreference("system");
    store.getState().syncSystemTheme(true);
    expect(store.getState().resolvedTheme).toBe("dark");
    store.getState().syncSystemTheme(false);
    expect(store.getState().resolvedTheme).toBe("light");
  });

  it("supports AI hint with independent selectable strength in both PvE and PvP", async () => {
    const requests: ThinkRequest[] = [];
    const fake = createFakeEngine(
      [
        { x: 7, y: 7 }, // Hint for Black in PvE
        { x: 8, y: 8 }, // AI White reply in PvE
        { x: 6, y: 7 }, // Hint for White in PvP
      ],
      requests,
    );
    const store = createGameStore(fake);
    await store.getState().initEngine();
    await store.getState().newGame({ mode: "pve", humanColor: STONE.BLACK, difficulty: "easy" });

    // Select master strength for hints while opponent remains easy
    store.getState().setHintDifficulty("master");
    expect(store.getState().difficulty).toBe("easy");
    expect(store.getState().hintDifficulty).toBe("master");

    await store.getState().requestHint();
    expect(requests[0]?.difficulty).toBe("master");
    expect(requests[0]?.aiColor).toBe(STONE.BLACK);
    expect(store.getState().hintCoord).toEqual({ x: 7, y: 7 });
    expect(store.getState().hintElapsedMs).toBe(42);

    // Applying hint plays Black's recommended move, clears hint, and triggers Easy AI White reply
    await store.getState().applyHint();
    expect(store.getState().hintCoord).toBeNull();
    expect(store.getState().snapshot.history).toHaveLength(2);
    expect(requests[1]?.difficulty).toBe("easy");
    expect(requests[1]?.aiColor).toBe(STONE.WHITE);

    // Hint also works in PvP for White's turn with chosen strength
    await store.getState().newGame({ mode: "pvp" });
    store.getState().setHintDifficulty("medium");
    await store.getState().playAt(7, 7); // Black plays
    await store.getState().requestHint();
    expect(requests[2]?.difficulty).toBe("medium");
    expect(requests[2]?.aiColor).toBe(STONE.WHITE);
    expect(store.getState().hintCoord).toEqual({ x: 6, y: 7 });

    // Undo clears active hint
    store.getState().undo();
    expect(store.getState().hintCoord).toBeNull();
  });
});
