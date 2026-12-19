import { BLACK, WHITE } from '@gomoku/core'
import type { EngineMoveResult, IGomokuEngine, ThinkingListener } from '@gomoku/engine'
import { MemoryStorage } from '@gomoku/platform'
import { describe, expect, it, vi } from 'vitest'
import { createGameStore } from '../src/stores/gameStore'

function createMockEngine(nextMove: () => EngineMoveResult): IGomokuEngine & {
  turnCalls: number
  startCalls: number
  configuredRules: string[]
} {
  let listener: ThinkingListener | null = null
  const mock = {
    turnCalls: 0,
    startCalls: 0,
    configuredRules: [] as string[],
    init: vi.fn(async () => {}),
    start: vi.fn(async () => {
      mock.startCalls++
    }),
    configure: vi.fn((options: { rule?: string }) => {
      if (options.rule) mock.configuredRules.push(options.rule)
    }),
    begin: vi.fn(async () => nextMove()),
    turn: vi.fn(async () => {
      mock.turnCalls++
      listener?.({ depth: 8, winrate: 0.55 })
      return nextMove()
    }),
    board: vi.fn(async () => nextMove()),
    stop: vi.fn(async () => {}),
    dispose: vi.fn(() => {}),
    onThinking(cb: ThinkingListener) {
      listener = cb
      return () => {
        listener = null
      }
    },
    getVariant: () => 'single' as const,
  }
  return mock
}

describe('gameStore', () => {
  it('supports local PvP mode, win detection, and blocks moves after win', async () => {
    const storage = new MemoryStorage()
    storage.set('settings', { mode: 'pvp', rule: 'freestyle', timeoutTurnMs: 1000 })
    const store = createGameStore({ storage })

    const seq: Array<[number, number]> = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
      [3, 0],
      [3, 1],
      [4, 0],
    ]
    for (const [x, y] of seq) {
      await store.getState().playMove(x, y)
    }

    expect(store.getState().snapshot.status).toBe('black_win')
    await store.getState().playMove(10, 10)
    expect(store.getState().snapshot.moves).toHaveLength(9)
  })

  it('triggers AI reply in PvE mode, rolls back pair on undo, and resets cleanly', async () => {
    const storage = new MemoryStorage()
    const engine = createMockEngine(() => ({ coord: { x: 7, y: 8 }, info: { depth: 8 } }))
    const store = createGameStore({ storage, engineFactory: () => engine })

    await store.getState().initEngine()
    expect(store.getState().engineStatus).toBe('ready')
    expect(store.getState().engineVariant).toBe('single')

    await store.getState().playMove(7, 7)
    expect(engine.turnCalls).toBe(1)
    expect(store.getState().snapshot.moves).toHaveLength(2)
    expect(store.getState().snapshot.moves[0]?.stone).toBe(BLACK)
    expect(store.getState().snapshot.moves[1]?.stone).toBe(WHITE)
    expect(store.getState().thinkingInfo?.depth).toBe(8)

    await store.getState().undo()
    expect(store.getState().snapshot.moves).toHaveLength(0)
    expect(engine.startCalls).toBe(1)

    await store.getState().resetGame()
    expect(engine.startCalls).toBe(2)
  })

  it('persists rule, mode, and timeout settings via platform storage', async () => {
    const storage = new MemoryStorage()
    const engine = createMockEngine(() => ({ coord: { x: 7, y: 8 } }))
    const store = createGameStore({ storage, engineFactory: () => engine })

    await store.getState().initEngine()
    await store.getState().setRule('renju')
    store.getState().setTimeoutTurnMs(2500)
    await store.getState().setMode('pvp')

    expect(engine.configuredRules).toContain('renju')
    const saved = storage.get<{ mode: string; rule: string; timeoutTurnMs: number }>('settings')
    expect(saved).toMatchObject({ mode: 'pvp', rule: 'renju', timeoutTurnMs: 2500 })
  })
})
