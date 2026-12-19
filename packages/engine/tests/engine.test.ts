import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STONE } from "@gomoku/core";
import { describe, expect, it, vi } from "vitest";
import {
  DIFFICULTY_PROFILES,
  type EngineTransport,
  RapfiWasmEngine,
  formatBoardCommand,
  formatDifficultyCommands,
  formatRuleInfoCommand,
  formatStartCommand,
  parseGomocupLine,
  ruleToGomocupCode,
} from "../src";

function createMockTransport() {
  const sent: string[] = [];
  let stdoutCb: ((line: string) => void) | null = null;
  let stderrCb: ((line: string) => void) | null = null;
  let readyCb: (() => void) | null = null;
  let errorCb: ((err: Error) => void) | null = null;
  let terminated = false;

  const transport: EngineTransport = {
    sendCommand(cmd) {
      sent.push(cmd);
    },
    onStdout(cb) {
      stdoutCb = cb;
    },
    onStderr(cb) {
      stderrCb = cb;
    },
    onReady(cb) {
      readyCb = cb;
    },
    onError(cb) {
      errorCb = cb;
    },
    terminate() {
      terminated = true;
    },
  };

  return {
    transport,
    sent,
    emitReady: () => readyCb?.(),
    emitStdout: (line: string) => stdoutCb?.(line),
    emitStderr: (line: string) => stderrCb?.(line),
    emitError: (err: Error) => errorCb?.(err),
    isTerminated: () => terminated,
  };
}

describe("@gomoku/engine protocol and Rapfi WASM adapter", () => {
  it("formats Gomocup commands accurately for freestyle, standard, and renju", () => {
    expect(formatStartCommand(15)).toBe("START 15");
    expect(ruleToGomocupCode("freestyle")).toBe(0);
    expect(ruleToGomocupCode("standard")).toBe(1);
    expect(ruleToGomocupCode("renju")).toBe(4);
    expect(formatRuleInfoCommand("renju")).toBe("INFO RULE 4");

    expect(formatBoardCommand([], STONE.BLACK)).toBe("BEGIN");
    expect(
      formatBoardCommand(
        [
          { x: 7, y: 7, color: STONE.BLACK, moveNumber: 1 },
          { x: 8, y: 7, color: STONE.WHITE, moveNumber: 2 },
        ],
        STONE.BLACK,
      ),
    ).toBe("BOARD 7,7,1 8,7,2 DONE");

    // When AI is White, Black stones are field 2 and White stones are field 1
    expect(
      formatBoardCommand([{ x: 7, y: 7, color: STONE.BLACK, moveNumber: 1 }], STONE.WHITE),
    ).toBe("BOARD 7,7,2 DONE");

    const diffCmds = formatDifficultyCommands(DIFFICULTY_PROFILES.medium);
    expect(diffCmds).toContain("INFO TIMEOUT_TURN 600");
    expect(diffCmds).toContain("INFO STRENGTH 65");
  });

  it("parses Gomocup stdout lines including moves, thinking info, messages, and errors", () => {
    expect(parseGomocupLine("OK")).toEqual({ kind: "ok" });
    expect(parseGomocupLine("7,8")).toEqual({ kind: "move", coord: { x: 7, y: 8 } });
    expect(parseGomocupLine("MESSAGE searching...")).toEqual({
      kind: "message",
      text: "searching...",
    });
    expect(parseGomocupLine("ERROR invalid board")).toEqual({
      kind: "error",
      text: "invalid board",
    });

    const depth = parseGomocupLine("INFO DEPTH 12");
    expect(depth.kind).toBe("info");
    if (depth.kind === "info") {
      expect(depth.parsed.depth).toBe(12);
    }

    const bestline = parseGomocupLine("INFO BESTLINE 7,7 8,8 6,6");
    expect(bestline.kind).toBe("info");
    if (bestline.kind === "info") {
      expect(bestline.parsed.bestLine).toEqual([
        { x: 7, y: 7 },
        { x: 8, y: 8 },
        { x: 6, y: 6 },
      ]);
    }
  });

  it("runs full init -> think -> progress -> move lifecycle over transport", async () => {
    const mock = createMockTransport();
    const engine = new RapfiWasmEngine({
      createTransport: () => mock.transport,
    });

    const initPromise = engine.init();
    mock.emitReady();
    await initPromise;
    expect(engine.getStatus().ready).toBe(true);

    const progressSpy = vi.fn();
    const thinkPromise = engine.think({
      boardSize: 15,
      rule: "freestyle",
      history: [{ x: 7, y: 7, color: STONE.BLACK, moveNumber: 1 }],
      aiColor: STONE.WHITE,
      difficulty: "easy",
      onProgress: progressSpy,
    });

    expect(mock.sent[0]).toBe("START 15");
    expect(mock.sent).toContain("INFO RULE 0");
    expect(mock.sent[mock.sent.length - 1]).toBe("BOARD 7,7,2 DONE");

    mock.emitStdout("OK");
    mock.emitStdout("INFO DEPTH 4");
    mock.emitStdout("INFO WINRATE 0.52");
    mock.emitStdout("8,8");

    const result = await thinkPromise;
    expect(result.move).toEqual({ x: 8, y: 8 });
    expect(result.info.depth).toBe(4);
    expect(result.info.winRate).toBeCloseTo(0.52);
    expect(progressSpy).toHaveBeenCalledTimes(2);
    expect(engine.getStatus().thinking).toBe(false);

    engine.dispose();
    expect(mock.isTerminated()).toBe(true);
  });

  it("resets engine board with START before BEGIN when starting a new game after prior moves", async () => {
    const mock = createMockTransport();
    const engine = new RapfiWasmEngine({
      createTransport: () => mock.transport,
    });

    const initPromise = engine.init();
    mock.emitReady();
    await initPromise;

    // First game move (non-empty board)
    const firstThink = engine.think({
      boardSize: 15,
      rule: "freestyle",
      history: [{ x: 7, y: 7, color: STONE.BLACK, moveNumber: 1 }],
      aiColor: STONE.WHITE,
      difficulty: "easy",
    });
    mock.emitStdout("8,8");
    await firstThink;

    const prevCount = mock.sent.length;

    // New game with AI moving first (empty board -> BEGIN)
    const secondThink = engine.think({
      boardSize: 15,
      rule: "freestyle",
      history: [],
      aiColor: STONE.BLACK,
      difficulty: "easy",
    });
    const newCommands = mock.sent.slice(prevCount);
    expect(newCommands[0]).toBe("START 15");
    expect(newCommands[newCommands.length - 1]).toBe("BEGIN");

    mock.emitStdout("MESSAGE depth 6-10 ev +15 n 420");
    mock.emitStdout("7,7");
    const result = await secondThink;
    expect(result.move).toEqual({ x: 7, y: 7 });
    expect(result.info.depth).toBe(6);
    expect(result.info.evalText).toBe("+15");

    engine.dispose();
  });

  it("verifies bundled Rapfi WASM binaries and data files exist in repository", () => {
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const rapfiDir = resolve(currentDir, "../../../apps/app/public/engines/rapfi");
    const requiredFiles = [
      "rapfi-single.js",
      "rapfi-single.wasm",
      "rapfi-single.data",
      "rapfi-multi.js",
      "rapfi-multi.wasm",
      "rapfi-multi.data",
      "rapfi-multi.worker.js",
      "NOTICE.md",
    ];

    for (const file of requiredFiles) {
      const fullPath = resolve(rapfiDir, file);
      expect(existsSync(fullPath), `Missing bundled Rapfi asset: ${file}`).toBe(true);
    }

    // Verify valid WebAssembly binary header (\0asm)
    for (const wasmFile of ["rapfi-single.wasm", "rapfi-multi.wasm"]) {
      const buf = readFileSync(resolve(rapfiDir, wasmFile));
      expect(buf.length).toBeGreaterThan(100_000);
      expect(buf[0]).toBe(0x00);
      expect(buf[1]).toBe(0x61); // 'a'
      expect(buf[2]).toBe(0x73); // 's'
      expect(buf[3]).toBe(0x6d); // 'm'
    }
  });
});
