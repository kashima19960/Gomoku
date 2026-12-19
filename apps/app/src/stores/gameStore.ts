import {
  BLACK,
  BOARD_SIZE,
  type GameSnapshot,
  GomokuGame,
  type PlayerStone,
  type RuleType,
  WHITE,
} from '@gomoku/core'
import {
  type EngineStatus,
  type EngineThinkingInfo,
  type EngineVariant,
  type IGomokuEngine,
  RapfiWasmAdapter,
} from '@gomoku/engine'
import { type IKeyValueStorage, createStorage } from '@gomoku/platform'
import { createStore } from 'zustand/vanilla'

export type GameMode = 'pve' | 'pvp'

export interface GameSettings {
  mode: GameMode
  rule: RuleType
  timeoutTurnMs: number
  humanStone: PlayerStone
}

const SETTINGS_KEY = 'settings'

const DEFAULT_SETTINGS: GameSettings = {
  mode: 'pve',
  rule: 'freestyle',
  timeoutTurnMs: 1000,
  humanStone: BLACK,
}

export interface GameStoreState {
  mode: GameMode
  humanStone: PlayerStone
  rule: RuleType
  timeoutTurnMs: number
  snapshot: GameSnapshot
  engineStatus: EngineStatus
  engineVariant: EngineVariant | null
  thinkingInfo: EngineThinkingInfo | null
  error: string | null
  initEngine: () => Promise<void>
  playMove: (x: number, y: number) => Promise<void>
  undo: () => Promise<void>
  resetGame: () => Promise<void>
  setMode: (mode: GameMode) => Promise<void>
  setRule: (rule: RuleType) => Promise<void>
  setTimeoutTurnMs: (ms: number) => void
  disposeEngine: () => void
}

export interface CreateGameStoreOptions {
  engineFactory?: () => IGomokuEngine
  storage?: IKeyValueStorage
  boardSize?: number
}

function loadSettings(storage: IKeyValueStorage): GameSettings {
  const saved = storage.get<Partial<GameSettings>>(SETTINGS_KEY)
  if (!saved) {
    return { ...DEFAULT_SETTINGS }
  }
  return {
    mode: saved.mode === 'pvp' ? 'pvp' : 'pve',
    rule:
      saved.rule === 'standard' || saved.rule === 'renju' || saved.rule === 'freestyle'
        ? saved.rule
        : DEFAULT_SETTINGS.rule,
    timeoutTurnMs:
      typeof saved.timeoutTurnMs === 'number' && saved.timeoutTurnMs >= 100
        ? saved.timeoutTurnMs
        : DEFAULT_SETTINGS.timeoutTurnMs,
    humanStone: saved.humanStone === WHITE ? WHITE : BLACK,
  }
}

export function createGameStore(options: CreateGameStoreOptions = {}) {
  const storage = options.storage ?? createStorage()
  const engineFactory = options.engineFactory ?? (() => new RapfiWasmAdapter())
  const boardSize = options.boardSize ?? BOARD_SIZE

  const initial = loadSettings(storage)
  const game = new GomokuGame({ size: boardSize, rule: initial.rule })

  let engine: IGomokuEngine | null = null
  let unsubscribeThinking: (() => void) | null = null
  let requestSeq = 0

  const persistSettings = (state: GameStoreState) => {
    storage.set<GameSettings>(SETTINGS_KEY, {
      mode: state.mode,
      rule: state.rule,
      timeoutTurnMs: state.timeoutTurnMs,
      humanStone: state.humanStone,
    })
  }

  return createStore<GameStoreState>((set, get) => {
    const syncAndRequestAi = async (
      mode: 'begin' | 'turn' | 'board',
      lastCoord?: { x: number; y: number },
    ) => {
      if (!engine || get().engineStatus === 'loading' || get().engineStatus === 'error') {
        return
      }
      const seq = ++requestSeq
      set({ engineStatus: 'thinking', error: null, thinkingInfo: null })

      try {
        const snapshot = get().snapshot
        const aiStone: PlayerStone = get().humanStone === BLACK ? WHITE : BLACK
        let result: Awaited<ReturnType<IGomokuEngine['begin']>>
        if (mode === 'begin') {
          result = await engine.begin()
        } else if (mode === 'turn' && lastCoord) {
          result = await engine.turn(lastCoord)
        } else {
          result = await engine.board(snapshot.moves, aiStone)
        }

        if (seq !== requestSeq) {
          return
        }

        const aiMove = game.placeStone(result.coord.x, result.coord.y)
        if (!aiMove.ok) {
          set({
            engineStatus: 'error',
            error: `AI returned invalid move (${result.coord.x},${result.coord.y}): ${aiMove.reason ?? 'unknown'}`,
          })
          return
        }

        set({
          snapshot: aiMove.snapshot,
          engineStatus: 'ready',
          thinkingInfo: result.info ?? get().thinkingInfo,
        })
      } catch (err) {
        if (seq !== requestSeq) {
          return
        }
        set({
          engineStatus: 'error',
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }

    return {
      mode: initial.mode,
      humanStone: initial.humanStone,
      rule: initial.rule,
      timeoutTurnMs: initial.timeoutTurnMs,
      snapshot: game.getSnapshot(),
      engineStatus: 'idle',
      engineVariant: null,
      thinkingInfo: null,
      error: null,

      async initEngine() {
        if (engine && get().engineStatus === 'ready') {
          return
        }
        set({ engineStatus: 'loading', error: null })
        try {
          if (unsubscribeThinking) {
            unsubscribeThinking()
            unsubscribeThinking = null
          }
          if (engine) {
            engine.dispose()
          }

          const instance = engineFactory()
          engine = instance
          unsubscribeThinking = instance.onThinking((info) => {
            set((prev) => ({ thinkingInfo: { ...prev.thinkingInfo, ...info } }))
          })

          await instance.init({
            baseUrl: '/engines/rapfi',
            boardSize,
            rule: get().rule,
            timeoutTurnMs: get().timeoutTurnMs,
          })

          set({
            engineStatus: 'ready',
            engineVariant: instance.getVariant(),
            error: null,
          })

          const state = get()
          if (
            state.mode === 'pve' &&
            state.snapshot.status === 'playing' &&
            state.snapshot.currentTurn !== state.humanStone &&
            state.snapshot.moves.length === 0
          ) {
            await syncAndRequestAi('begin')
          }
        } catch (err) {
          set({
            engineStatus: 'error',
            error: err instanceof Error ? err.message : String(err),
          })
        }
      },

      async playMove(x: number, y: number) {
        const state = get()
        if (state.snapshot.status !== 'playing') {
          return
        }
        if (state.mode === 'pve' && state.engineStatus === 'thinking') {
          return
        }
        if (state.mode === 'pve' && state.snapshot.currentTurn !== state.humanStone) {
          return
        }

        const result = game.placeStone(x, y)
        if (!result.ok) {
          return
        }

        set({ snapshot: result.snapshot, error: null })

        if (state.mode === 'pve' && result.snapshot.status === 'playing') {
          await syncAndRequestAi('turn', { x, y })
        }
      },

      async undo() {
        const state = get()
        if (state.snapshot.moves.length === 0) {
          return
        }

        requestSeq++
        if (engine && state.engineStatus === 'thinking') {
          await engine.stop()
          set({ engineStatus: 'ready' })
        }

        const steps = state.mode === 'pve' && state.snapshot.moves.length >= 2 ? 2 : 1
        game.undo(steps)
        const nextSnapshot = game.getSnapshot()
        set({ snapshot: nextSnapshot, thinkingInfo: null, error: null })

        if (engine && state.mode === 'pve') {
          try {
            await engine.start(boardSize)
            engine.configure({
              rule: get().rule,
              timeoutTurnMs: get().timeoutTurnMs,
            })
            if (nextSnapshot.moves.length > 0 && nextSnapshot.currentTurn !== state.humanStone) {
              await syncAndRequestAi('board')
            }
          } catch (err) {
            set({
              engineStatus: 'error',
              error: err instanceof Error ? err.message : String(err),
            })
          }
        }
      },

      async resetGame() {
        requestSeq++
        if (engine && get().engineStatus === 'thinking') {
          await engine.stop()
        }
        const nextSnapshot = game.reset(get().rule)
        set({
          snapshot: nextSnapshot,
          thinkingInfo: null,
          error: null,
          engineStatus: engine ? 'ready' : get().engineStatus,
        })

        if (engine && get().mode === 'pve') {
          try {
            await engine.start(boardSize)
            engine.configure({
              rule: get().rule,
              timeoutTurnMs: get().timeoutTurnMs,
            })
            if (get().humanStone === WHITE) {
              await syncAndRequestAi('begin')
            }
          } catch (err) {
            set({
              engineStatus: 'error',
              error: err instanceof Error ? err.message : String(err),
            })
          }
        }
      },

      async setMode(mode: GameMode) {
        if (get().mode === mode) {
          return
        }
        set({ mode })
        persistSettings(get())
        await get().resetGame()
      },

      async setRule(rule: RuleType) {
        if (get().rule === rule) {
          return
        }
        set({ rule })
        persistSettings(get())
        if (engine) {
          engine.configure({ rule })
        }
        await get().resetGame()
      },

      setTimeoutTurnMs(ms: number) {
        set({ timeoutTurnMs: ms })
        persistSettings(get())
        if (engine) {
          engine.configure({ timeoutTurnMs: ms })
        }
      },

      disposeEngine() {
        requestSeq++
        if (unsubscribeThinking) {
          unsubscribeThinking()
          unsubscribeThinking = null
        }
        if (engine) {
          engine.dispose()
          engine = null
        }
        set({ engineStatus: 'disposed', engineVariant: null })
      },
    }
  })
}

export const gameStore = createGameStore()
