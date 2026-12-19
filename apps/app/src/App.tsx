import { detectRuntime } from '@gomoku/platform'
import { useEffect, useMemo } from 'react'
import { useStore } from 'zustand'
import { Board } from './components/Board'
import { ControlPanel } from './components/ControlPanel'
import { gameStore } from './stores/gameStore'

export function App() {
  const state = useStore(gameStore)
  const runtime = useMemo(() => detectRuntime(), [])

  useEffect(() => {
    void gameStore.getState().initEngine()
    return () => {
      gameStore.getState().disposeEngine()
    }
  }, [])

  const boardDisabled =
    state.snapshot.status !== 'playing' ||
    (state.mode === 'pve' &&
      (state.engineStatus === 'thinking' || state.snapshot.currentTurn !== state.humanStone))

  return (
    <main className="app-shell">
      <section className="board-stage">
        <Board
          snapshot={state.snapshot}
          disabled={boardDisabled}
          onCellClick={(x, y) => {
            void state.playMove(x, y)
          }}
        />
      </section>
      <ControlPanel
        state={state}
        platform={runtime.platform}
        onUndo={() => {
          void state.undo()
        }}
        onReset={() => {
          void state.resetGame()
        }}
        onRetryEngine={() => {
          void state.initEngine()
        }}
        onModeChange={(mode) => {
          void state.setMode(mode)
        }}
        onRuleChange={(rule) => {
          void state.setRule(rule)
        }}
        onTimeoutChange={(ms) => {
          state.setTimeoutTurnMs(ms)
        }}
      />
    </main>
  )
}
