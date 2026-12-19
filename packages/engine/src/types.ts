import type { Coord, Move, PlayerStone, RuleType } from '@gomoku/core'

export type EngineVariant = 'multi' | 'single'

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'thinking' | 'error' | 'disposed'

export interface EngineThinkingInfo {
  depth?: number
  seldepth?: number
  nodes?: number
  totalnodes?: number
  totaltime?: number
  speed?: number
  eval?: string
  winrate?: number
  bestline?: Coord[]
  message?: string
}

export interface EngineMoveResult {
  coord: Coord
  info?: EngineThinkingInfo
}

export interface EngineConfig {
  /** Base URL where Rapfi assets live (e.g. '/engines/rapfi'). */
  baseUrl?: string
  boardSize?: number
  rule?: RuleType
  timeoutTurnMs?: number
  timeoutMatchMs?: number
  preferMultiThread?: boolean
}

export interface EngineConfigureOptions {
  rule?: RuleType
  timeoutTurnMs?: number
  timeoutMatchMs?: number
  threadNum?: number
}

export type ThinkingListener = (info: EngineThinkingInfo) => void

export interface IGomokuEngine {
  init(config?: EngineConfig): Promise<void>
  start(boardSize?: number): Promise<void>
  configure(options: EngineConfigureOptions): void
  begin(): Promise<EngineMoveResult>
  turn(opponentMove: Coord): Promise<EngineMoveResult>
  board(moves: readonly Move[], aiStone: PlayerStone): Promise<EngineMoveResult>
  stop(): Promise<void>
  dispose(): void
  onThinking(listener: ThinkingListener): () => void
  getVariant(): EngineVariant
}
