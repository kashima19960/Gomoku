import type { Coord, Move, PlayerStone } from '@gomoku/core'
import type {
  EngineConfig,
  EngineConfigureOptions,
  EngineMoveResult,
  EngineVariant,
  IGomokuEngine,
  ThinkingListener,
} from './types'

/**
 * Reserved adapter skeleton for running a native Rapfi binary via Tauri Sidecar on desktop.
 * Cross-platform builds use {@link RapfiWasmAdapter} by default.
 */
export class NativeSidecarAdapter implements IGomokuEngine {
  private notImplemented(): never {
    throw new Error('NativeSidecarAdapter is not yet configured; use RapfiWasmAdapter instead.')
  }

  async init(_config?: EngineConfig): Promise<void> {
    this.notImplemented()
  }

  async start(_boardSize?: number): Promise<void> {
    this.notImplemented()
  }

  configure(_options: EngineConfigureOptions): void {
    this.notImplemented()
  }

  async begin(): Promise<EngineMoveResult> {
    this.notImplemented()
  }

  async turn(_opponentMove: Coord): Promise<EngineMoveResult> {
    this.notImplemented()
  }

  async board(_moves: readonly Move[], _aiStone: PlayerStone): Promise<EngineMoveResult> {
    this.notImplemented()
  }

  async stop(): Promise<void> {
    this.notImplemented()
  }

  dispose(): void {
    // No-op until sidecar process management is wired up.
  }

  onThinking(_listener: ThinkingListener): () => void {
    return () => {}
  }

  getVariant(): EngineVariant {
    return 'multi'
  }
}
