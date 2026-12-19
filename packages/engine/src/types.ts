import type { Coord, Move, PlayerColor, RuleType } from "@gomoku/core";

export type EngineDifficulty = "easy" | "medium" | "hard" | "master";

export interface DifficultyProfile {
  id: EngineDifficulty;
  label: string;
  /** Time budget per turn in milliseconds (INFO TIMEOUT_TURN) */
  timeoutTurnMs: number;
  /** Optional max search depth (INFO MAX_DEPTH, 0 = unlimited) */
  maxDepth: number;
  /** Optional max nodes (INFO MAX_NODE, 0 = unlimited) */
  maxNodes: number;
  /** Rapfi strength percentage (0..100, INFO STRENGTH) */
  strength: number;
}

export const DIFFICULTY_PROFILES: Record<EngineDifficulty, DifficultyProfile> = {
  easy: {
    id: "easy",
    label: "入门",
    timeoutTurnMs: 250,
    maxDepth: 2,
    maxNodes: 2000,
    strength: 35,
  },
  medium: {
    id: "medium",
    label: "进阶",
    timeoutTurnMs: 600,
    maxDepth: 5,
    maxNodes: 25000,
    strength: 65,
  },
  hard: {
    id: "hard",
    label: "高手",
    timeoutTurnMs: 1200,
    maxDepth: 9,
    maxNodes: 0,
    strength: 90,
  },
  master: {
    id: "master",
    label: "大师",
    timeoutTurnMs: 2500,
    maxDepth: 0,
    maxNodes: 0,
    strength: 100,
  },
};

export interface EngineThinkingInfo {
  depth?: number;
  selDepth?: number;
  nodes?: number;
  speed?: number;
  evalText?: string;
  winRate?: number;
  bestLine?: Coord[];
  message?: string;
}

export interface ThinkRequest {
  boardSize: number;
  rule: RuleType;
  history: ReadonlyArray<Move>;
  aiColor: PlayerColor;
  difficulty: EngineDifficulty;
  onProgress?: (info: EngineThinkingInfo) => void;
}

export interface ThinkResult {
  move: Coord;
  info: EngineThinkingInfo;
  elapsedMs: number;
}

export type EngineBackendKind = "rapfi-wasm-single" | "rapfi-wasm-multi" | "rapfi-native-sidecar";

export interface EngineStatus {
  ready: boolean;
  thinking: boolean;
  backend: EngineBackendKind;
  loadingProgress: number;
  error: string | null;
}

export type ParsedGomocupLine =
  | { kind: "ok" }
  | { kind: "move"; coord: Coord }
  | { kind: "info"; field: string; value: string; parsed: Partial<EngineThinkingInfo> }
  | { kind: "message"; text: string }
  | { kind: "error"; text: string }
  | { kind: "unknown"; raw: string };
