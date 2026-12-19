import {
  type Coord,
  DEFAULT_BOARD_SIZE,
  type ForbiddenReason,
  type GameMode,
  type GameSnapshot,
  GomokuGame,
  type PlayerColor,
  type RuleType,
  STONE,
  getStone,
  opponentOf,
} from "@gomoku/core";
import {
  type EngineDifficulty,
  type EngineThinkingInfo,
  type IGomokuEngine,
  RapfiWasmEngine,
} from "@gomoku/engine";
import {
  type ResolvedTheme,
  type RuntimeInfo,
  type ThemePreference,
  applyThemeToDocument,
  createSafeStorage,
  detectRuntime,
  getSystemPrefersDark,
  playStoneSound,
  resolveTheme,
} from "@gomoku/platform";
import { create } from "zustand";

const THEME_STORAGE_KEY = "gomoku.theme";
const storage = createSafeStorage();

function loadInitialThemePreference(): ThemePreference {
  const saved = storage.getItem(THEME_STORAGE_KEY);
  if (saved === "light" || saved === "dark" || saved === "system") {
    return saved;
  }
  return "system";
}

function forbiddenLabel(reason?: ForbiddenReason): string {
  switch (reason) {
    case "overline":
      return "长连禁手（六子及以上）";
    case "double-four":
      return "四四禁手";
    case "double-three":
      return "三三禁手";
    default:
      return "禁手点";
  }
}

export interface GameStoreState {
  runtime: RuntimeInfo;
  mode: GameMode;
  rule: RuleType;
  humanColor: PlayerColor;
  difficulty: EngineDifficulty;
  hintDifficulty: EngineDifficulty;
  snapshot: GameSnapshot;
  forbiddenCoords: Array<{ x: number; y: number; reason: ForbiddenReason }>;
  hintCoord: Coord | null;
  hintThinking: boolean;
  hintInfo: EngineThinkingInfo;
  hintElapsedMs: number | null;
  showMoveNumbers: boolean;
  soundEnabled: boolean;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  engineReady: boolean;
  engineInitializing: boolean;
  aiThinking: boolean;
  aiInfo: EngineThinkingInfo;
  aiLastElapsedMs: number | null;
  engineError: string | null;
  notice: string | null;

  initEngine: () => Promise<void>;
  playAt: (x: number, y: number) => Promise<void>;
  requestHint: () => Promise<void>;
  applyHint: () => Promise<void>;
  clearHint: () => void;
  undo: () => void;
  resign: () => void;
  newGame: (overrides?: {
    mode?: GameMode;
    rule?: RuleType;
    humanColor?: PlayerColor;
    difficulty?: EngineDifficulty;
  }) => Promise<void>;
  setDifficulty: (difficulty: EngineDifficulty) => void;
  setHintDifficulty: (difficulty: EngineDifficulty) => void;
  setShowMoveNumbers: (show: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setThemePreference: (pref: ThemePreference) => void;
  syncSystemTheme: (prefersDark: boolean) => void;
  clearNotice: () => void;
}

export function createGameStore(customEngine?: IGomokuEngine) {
  const game = new GomokuGame({ boardSize: DEFAULT_BOARD_SIZE, rule: "freestyle" });
  const engine: IGomokuEngine =
    customEngine ??
    new RapfiWasmEngine({
      assetBaseUrl: `${import.meta.env?.BASE_URL ?? "/"}engines/rapfi`,
    });

  let searchGeneration = 0;

  const initialPref = loadInitialThemePreference();
  const initialResolved = resolveTheme(initialPref, getSystemPrefersDark());
  applyThemeToDocument(initialResolved);

  const computeForbidden = () =>
    game.getForbiddenMoves().map((item) => ({
      x: item.coord.x,
      y: item.coord.y,
      reason: item.reason,
    }));

  return create<GameStoreState>((set, get) => {
    const triggerAiTurnIfNeeded = async () => {
      const state = get();
      if (state.mode !== "pve") return;
      if (state.snapshot.status !== "playing") return;

      const aiColor = opponentOf(state.humanColor);
      if (state.snapshot.currentTurn !== aiColor) return;

      const currentGen = ++searchGeneration;
      set({
        aiThinking: true,
        aiInfo: {},
        engineError: null,
        notice: null,
      });

      try {
        if (!get().engineReady) {
          await get().initEngine();
        }
        if (currentGen !== searchGeneration) {
          return;
        }

        const result = await engine.think({
          boardSize: state.snapshot.boardSize,
          rule: state.snapshot.rule,
          history: state.snapshot.history,
          aiColor,
          difficulty: state.difficulty,
          onProgress: (info) => {
            if (currentGen === searchGeneration) {
              set({ aiInfo: info });
            }
          },
        });

        if (currentGen !== searchGeneration) {
          return;
        }

        const moveRes = game.play(result.move.x, result.move.y);
        if (!moveRes.ok) {
          set({
            aiThinking: false,
            engineError: `AI 返回了非法落子 (${result.move.x}, ${result.move.y}): ${moveRes.message}`,
          });
          return;
        }

        playStoneSound(get().soundEnabled);
        set({
          snapshot: moveRes.snapshot,
          forbiddenCoords: computeForbidden(),
          aiThinking: false,
          aiInfo: result.info,
          aiLastElapsedMs: result.elapsedMs,
        });
      } catch (err) {
        if (currentGen !== searchGeneration) {
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        if (message !== "Search cancelled.") {
          set({
            aiThinking: false,
            engineError: `Rapfi 引擎异常: ${message}`,
          });
        } else {
          set({ aiThinking: false });
        }
      }
    };

    return {
      runtime: detectRuntime(),
      mode: "pve",
      rule: "freestyle",
      humanColor: STONE.BLACK,
      difficulty: "medium",
      hintDifficulty: "hard",
      snapshot: game.getSnapshot(),
      forbiddenCoords: [],
      hintCoord: null,
      hintThinking: false,
      hintInfo: {},
      hintElapsedMs: null,
      showMoveNumbers: false,
      soundEnabled: true,
      themePreference: initialPref,
      resolvedTheme: initialResolved,
      engineReady: false,
      engineInitializing: false,
      aiThinking: false,
      aiInfo: {},
      aiLastElapsedMs: null,
      engineError: null,
      notice: null,

      async initEngine() {
        if (get().engineReady || get().engineInitializing) {
          return;
        }
        set({ engineInitializing: true, engineError: null });
        try {
          await engine.init();
          set({ engineReady: true, engineInitializing: false, engineError: null });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          set({
            engineReady: false,
            engineInitializing: false,
            engineError: `Rapfi 初始化失败: ${message}`,
          });
        }
      },

      async playAt(x: number, y: number) {
        const state = get();
        if (state.snapshot.status !== "playing") return;
        if (state.hintThinking) return;
        if (
          state.mode === "pve" &&
          (state.aiThinking || state.snapshot.currentTurn !== state.humanColor)
        ) {
          return;
        }

        const res = game.play(x, y);
        if (!res.ok) {
          if (res.code === "forbidden") {
            set({ notice: `黑棋禁手：${forbiddenLabel(res.forbiddenReason)}` });
          }
          return;
        }

        playStoneSound(state.soundEnabled);
        set({
          snapshot: res.snapshot,
          forbiddenCoords: computeForbidden(),
          hintCoord: null,
          hintInfo: {},
          hintElapsedMs: null,
          notice: null,
        });

        if (state.mode === "pve" && res.snapshot.status === "playing") {
          await triggerAiTurnIfNeeded();
        }
      },

      async requestHint() {
        const state = get();
        if (state.snapshot.status !== "playing") return;
        if (state.aiThinking || state.hintThinking) return;
        if (state.mode === "pve" && state.snapshot.currentTurn !== state.humanColor) {
          return;
        }

        const currentGen = ++searchGeneration;
        set({
          hintThinking: true,
          hintCoord: null,
          hintInfo: {},
          hintElapsedMs: null,
          engineError: null,
          notice: null,
        });

        try {
          if (!get().engineReady) {
            await get().initEngine();
          }
          if (currentGen !== searchGeneration) {
            return;
          }

          const latest = get();
          const result = await engine.think({
            boardSize: latest.snapshot.boardSize,
            rule: latest.snapshot.rule,
            history: latest.snapshot.history,
            aiColor: latest.snapshot.currentTurn,
            difficulty: latest.hintDifficulty,
            onProgress: (info) => {
              if (currentGen === searchGeneration) {
                set({ hintInfo: info });
              }
            },
          });

          if (currentGen !== searchGeneration) {
            return;
          }

          const currentSnap = get().snapshot;
          if (
            getStone(currentSnap.board, currentSnap.boardSize, result.move.x, result.move.y) !==
            STONE.EMPTY
          ) {
            set({
              hintThinking: false,
              engineError: `AI 提示返回了已占用位置 (${result.move.x}, ${result.move.y})`,
            });
            return;
          }

          set({
            hintThinking: false,
            hintCoord: result.move,
            hintInfo: result.info,
            hintElapsedMs: result.elapsedMs,
          });
        } catch (err) {
          if (currentGen !== searchGeneration) {
            return;
          }
          const message = err instanceof Error ? err.message : String(err);
          if (message !== "Search cancelled.") {
            set({
              hintThinking: false,
              engineError: `AI 提示计算失败: ${message}`,
            });
          } else {
            set({ hintThinking: false });
          }
        }
      },

      async applyHint() {
        const coord = get().hintCoord;
        if (!coord) return;
        await get().playAt(coord.x, coord.y);
      },

      clearHint() {
        set({
          hintCoord: null,
          hintInfo: {},
          hintElapsedMs: null,
        });
      },

      undo() {
        const state = get();
        if (state.snapshot.history.length === 0) return;

        // Cancel any ongoing AI search or hint cleanly
        if (state.aiThinking || state.hintThinking) {
          searchGeneration += 1;
          engine.stop();
          set({ aiThinking: false, hintThinking: false, engineReady: false });
        }

        let steps = 1;
        if (state.mode === "pve") {
          const aiColor = opponentOf(state.humanColor);
          const lastMove = state.snapshot.lastMove;
          // If it's currently human's turn and AI moved last, undo both AI + human moves
          if (lastMove && lastMove.color === aiColor && state.snapshot.history.length >= 2) {
            steps = 2;
          }
        }

        const nextSnapshot = game.undo(steps);
        set({
          snapshot: nextSnapshot,
          forbiddenCoords: computeForbidden(),
          hintCoord: null,
          hintInfo: {},
          hintElapsedMs: null,
          notice: null,
          aiInfo: {},
        });

        // If human plays White and undid back to move 0, let AI make opening move again
        if (
          state.mode === "pve" &&
          nextSnapshot.status === "playing" &&
          nextSnapshot.currentTurn !== state.humanColor
        ) {
          void triggerAiTurnIfNeeded();
        }
      },

      resign() {
        const state = get();
        if (state.snapshot.status !== "playing") return;
        if (state.aiThinking || state.hintThinking) {
          searchGeneration += 1;
          engine.stop();
          set({ aiThinking: false, hintThinking: false, engineReady: false });
        }
        const resignColor = state.mode === "pve" ? state.humanColor : state.snapshot.currentTurn;
        const nextSnapshot = game.resign(resignColor);
        set({
          snapshot: nextSnapshot,
          forbiddenCoords: [],
          hintCoord: null,
          hintInfo: {},
          hintElapsedMs: null,
          notice: null,
        });
      },

      async newGame(overrides = {}) {
        const prev = get();
        if (prev.aiThinking || prev.hintThinking) {
          searchGeneration += 1;
          engine.stop();
          set({ aiThinking: false, hintThinking: false, engineReady: false });
        } else {
          searchGeneration += 1;
        }

        const nextMode = overrides.mode ?? prev.mode;
        const nextRule = overrides.rule ?? prev.rule;
        const nextHumanColor = overrides.humanColor ?? prev.humanColor;
        const nextDifficulty = overrides.difficulty ?? prev.difficulty;

        const nextSnapshot = game.reset({ boardSize: DEFAULT_BOARD_SIZE, rule: nextRule });

        set({
          mode: nextMode,
          rule: nextRule,
          humanColor: nextHumanColor,
          difficulty: nextDifficulty,
          snapshot: nextSnapshot,
          forbiddenCoords: computeForbidden(),
          hintCoord: null,
          hintThinking: false,
          hintInfo: {},
          hintElapsedMs: null,
          aiThinking: false,
          aiInfo: {},
          aiLastElapsedMs: null,
          notice: null,
          engineError: null,
        });

        if (nextMode === "pve" && nextHumanColor === STONE.WHITE) {
          await triggerAiTurnIfNeeded();
        }
      },

      setDifficulty(difficulty) {
        set({ difficulty });
      },

      setHintDifficulty(hintDifficulty) {
        set({ hintDifficulty });
      },

      setShowMoveNumbers(showMoveNumbers) {
        set({ showMoveNumbers });
      },

      setSoundEnabled(soundEnabled) {
        set({ soundEnabled });
      },

      setThemePreference(themePreference) {
        storage.setItem(THEME_STORAGE_KEY, themePreference);
        const resolved = resolveTheme(themePreference, getSystemPrefersDark());
        applyThemeToDocument(resolved);
        set({ themePreference, resolvedTheme: resolved });
      },

      syncSystemTheme(prefersDark) {
        const pref = get().themePreference;
        const resolved = resolveTheme(pref, prefersDark);
        applyThemeToDocument(resolved);
        set({ resolvedTheme: resolved });
      },

      clearNotice() {
        set({ notice: null });
      },
    };
  });
}

export const useGameStore = createGameStore();
