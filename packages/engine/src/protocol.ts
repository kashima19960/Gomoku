import { type Coord, type Move, type PlayerColor, type RuleType, STONE } from "@gomoku/core";
import type { DifficultyProfile, EngineThinkingInfo, ParsedGomocupLine } from "./types";

/**
 * Maps internal RuleType to Rapfi / Gomocup `INFO RULE` integer code.
 * 0 = Freestyle, 1 = Standard (exact 5), 4 = Renju (Black forbidden moves).
 */
export function ruleToGomocupCode(rule: RuleType): number {
  switch (rule) {
    case "freestyle":
      return 0;
    case "standard":
      return 1;
    case "renju":
      return 4;
  }
}

export function formatStartCommand(boardSize: number): string {
  return `START ${boardSize}`;
}

export function formatRuleInfoCommand(rule: RuleType): string {
  return `INFO RULE ${ruleToGomocupCode(rule)}`;
}

export function formatDifficultyCommands(profile: DifficultyProfile): string[] {
  return [
    `INFO TIMEOUT_TURN ${profile.timeoutTurnMs}`,
    "INFO TIMEOUT_MATCH 0",
    "INFO TIME_LEFT 2147483647",
    `INFO MAX_DEPTH ${profile.maxDepth}`,
    `INFO MAX_NODE ${profile.maxNodes}`,
    `INFO STRENGTH ${profile.strength}`,
    "INFO THREAD_NUM 1",
    "INFO SHOW_DETAIL 2",
    "INFO GAME_TYPE 1",
  ];
}

/**
 * Builds a single-line Gomocup `BOARD ... DONE` command (or `BEGIN` on an empty board).
 * Single-line whitespace-delimited framing matches Rapfi WASM's `gomocupLoopOnce()` stdin reader.
 * In Gomocup protocol:
 * - field = 1: side to move (engine's own stones)
 * - field = 2: opponent's stones
 */
export function formatBoardCommand(history: ReadonlyArray<Move>, aiColor: PlayerColor): string {
  if (history.length === 0) {
    return "BEGIN";
  }

  const tokens: string[] = ["BOARD"];
  for (const move of history) {
    const field = move.color === aiColor ? 1 : 2;
    tokens.push(`${move.x},${move.y},${field}`);
  }
  tokens.push("DONE");
  return tokens.join(" ");
}

/**
 * Parses a single stdout line emitted by Rapfi / Gomocup-compatible engines.
 */
export function parseGomocupLine(rawLine: string): ParsedGomocupLine {
  const line = rawLine.trim();
  if (!line) {
    return { kind: "unknown", raw: rawLine };
  }

  if (line === "OK") {
    return { kind: "ok" };
  }

  // Coordinate move response: "x,y"
  const moveMatch = /^(\d+)\s*,\s*(\d+)$/.exec(line);
  if (moveMatch) {
    return {
      kind: "move",
      coord: {
        x: Number.parseInt(moveMatch[1] ?? "0", 10),
        y: Number.parseInt(moveMatch[2] ?? "0", 10),
      },
    };
  }

  if (line.startsWith("ERROR ")) {
    return { kind: "error", text: line.slice(6).trim() };
  }

  if (line.startsWith("MESSAGE ")) {
    const text = line.slice(8).trim();
    const parsed: Partial<EngineThinkingInfo> = { message: text };
    const depthMatch = /\bdepth\s+(\d+)/i.exec(text);
    if (depthMatch?.[1]) {
      parsed.depth = Number.parseInt(depthMatch[1], 10);
    }
    const evalMatch = /\bev\s+([+-]?\w+)/i.exec(text);
    if (evalMatch?.[1]) {
      parsed.evalText = evalMatch[1];
    }
    const winrateMatch = /\bwinrate\s+(\d+(?:\.\d+)?)%?/i.exec(text);
    if (winrateMatch?.[1]) {
      const val = Number.parseFloat(winrateMatch[1]);
      if (!Number.isNaN(val)) {
        parsed.winRate = val > 1 ? val / 100 : val;
      }
    }
    if (
      parsed.depth !== undefined ||
      parsed.evalText !== undefined ||
      parsed.winRate !== undefined
    ) {
      return { kind: "info", field: "MESSAGE", value: text, parsed };
    }
    return { kind: "message", text };
  }

  if (line.startsWith("INFO ")) {
    const rest = line.slice(5).trim();
    const spaceIdx = rest.indexOf(" ");
    if (spaceIdx === -1) {
      return { kind: "unknown", raw: rawLine };
    }
    const field = rest.slice(0, spaceIdx).toUpperCase();
    const value = rest.slice(spaceIdx + 1).trim();
    const parsed: Partial<EngineThinkingInfo> = {};

    switch (field) {
      case "DEPTH":
        parsed.depth = Number.parseInt(value, 10);
        break;
      case "SELDEPTH":
        parsed.selDepth = Number.parseInt(value, 10);
        break;
      case "NODES":
      case "TOTALNODES":
        parsed.nodes = Number.parseInt(value, 10);
        break;
      case "SPEED":
        parsed.speed = Number.parseInt(value, 10);
        break;
      case "EVAL":
        parsed.evalText = value;
        break;
      case "WINRATE": {
        const rate = Number.parseFloat(value);
        if (!Number.isNaN(rate)) {
          parsed.winRate = rate;
        }
        break;
      }
      case "BESTLINE": {
        const coords: Coord[] = [];
        const matches = value.match(/\d+,\d+/g);
        if (matches) {
          for (const pair of matches) {
            const [xs, ys] = pair.split(",");
            coords.push({
              x: Number.parseInt(xs ?? "0", 10),
              y: Number.parseInt(ys ?? "0", 10),
            });
          }
        }
        parsed.bestLine = coords;
        break;
      }
    }

    return { kind: "info", field, value, parsed };
  }

  return { kind: "unknown", raw: rawLine };
}

export function isPlayerColor(value: number): value is PlayerColor {
  return value === STONE.BLACK || value === STONE.WHITE;
}
