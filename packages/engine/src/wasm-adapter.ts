import { BOARD_SIZE, type Coord, type Move, type PlayerStone } from '@gomoku/core'
import { detectRuntime } from '@gomoku/platform'
import {
  cmdBegin,
  cmdBoard,
  cmdEnd,
  cmdInfo,
  cmdRule,
  cmdStart,
  cmdStop,
  cmdTurn,
  parseEngineOutput,
} from './protocol'
import type {
  EngineConfig,
  EngineConfigureOptions,
  EngineMoveResult,
  EngineThinkingInfo,
  EngineVariant,
  IGomokuEngine,
  ThinkingListener,
} from './types'

interface PendingMove {
  resolve: (result: EngineMoveResult) => void
  reject: (err: Error) => void
  info: EngineThinkingInfo
  timer: ReturnType<typeof setTimeout> | null
}

interface PendingOk {
  resolve: () => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout> | null
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

function getWasmMemoryArgs(shared: boolean, maxMemoryMb = 512): WebAssembly.MemoryDescriptor {
  const pageBytes = 65536
  const pagesPerMb = (1024 * 1024) / pageBytes
  return {
    initial: 64 * pagesPerMb,
    maximum: maxMemoryMb * pagesPerMb,
    shared,
  }
}

export class RapfiWasmAdapter implements IGomokuEngine {
  private worker: Worker | null = null
  private variant: EngineVariant = 'single'
  private config: Required<
    Pick<
      EngineConfig,
      'baseUrl' | 'boardSize' | 'rule' | 'timeoutTurnMs' | 'timeoutMatchMs' | 'preferMultiThread'
    >
  > = {
    baseUrl: '/engines/rapfi',
    boardSize: BOARD_SIZE,
    rule: 'freestyle',
    timeoutTurnMs: 1000,
    timeoutMatchMs: 180000,
    preferMultiThread: true,
  }
  private pendingMove: PendingMove | null = null
  private pendingOk: PendingOk | null = null
  private thinkingListeners = new Set<ThinkingListener>()
  private disposed = false

  getVariant(): EngineVariant {
    return this.variant
  }

  onThinking(listener: ThinkingListener): () => void {
    this.thinkingListeners.add(listener)
    return () => {
      this.thinkingListeners.delete(listener)
    }
  }

  async init(config: EngineConfig = {}): Promise<void> {
    if (this.disposed) {
      throw new Error('RapfiWasmAdapter has already been disposed')
    }
    this.config = {
      ...this.config,
      ...config,
      baseUrl: normalizeBaseUrl(config.baseUrl ?? this.config.baseUrl),
    }

    const runtime = detectRuntime()
    const canMulti =
      this.config.preferMultiThread && runtime.sharedArrayBuffer && runtime.crossOriginIsolated
    this.variant = canMulti ? 'multi' : 'single'

    await this.spawnWorker()
    await this.start(this.config.boardSize)
    this.configure({
      rule: this.config.rule,
      timeoutTurnMs: this.config.timeoutTurnMs,
      timeoutMatchMs: this.config.timeoutMatchMs,
    })
  }

  private async spawnWorker(): Promise<void> {
    this.terminateWorker()

    const workerUrl = `${this.config.baseUrl}/rapfi.worker.js`
    const engineScriptName = this.variant === 'multi' ? 'rapfi-multi.js' : 'rapfi-single.js'
    const engineURL = `${this.config.baseUrl}/${engineScriptName}`
    const worker = new Worker(workerUrl)
    this.worker = worker

    await new Promise<void>((resolve, reject) => {
      let settled = false

      const finishResolve = () => {
        if (settled) return
        settled = true
        resolve()
      }

      const finishReject = (err: Error) => {
        if (settled) return
        settled = true
        reject(err)
      }

      worker.onmessage = (event: MessageEvent<{ type: string; data: unknown }>) => {
        const { type, data } = event.data
        if (type === 'ready') {
          finishResolve()
        } else if (type === 'error') {
          const message = typeof data === 'string' ? data : 'Rapfi worker initialization failed'
          const err = new Error(message)
          finishReject(err)
          this.rejectPending(err)
        } else if (type === 'stdout' && typeof data === 'string') {
          this.handleStdout(data)
        } else if (type === 'stderr' && typeof data === 'string') {
          this.emitThinking({ message: data })
        }
      }

      worker.onerror = (event) => {
        const err = new Error(event.message || 'Rapfi worker error')
        finishReject(err)
        this.rejectPending(err)
      }

      worker.postMessage({
        type: 'init',
        data: {
          engineURL,
          memoryArgs: this.variant === 'multi' ? getWasmMemoryArgs(true) : getWasmMemoryArgs(false),
        },
      })
    })
  }

  private sendRaw(command: string): void {
    if (!this.worker) {
      throw new Error('Rapfi worker is not initialized')
    }
    this.worker.postMessage({ type: 'command', data: command })
  }

  private emitThinking(info: EngineThinkingInfo): void {
    for (const listener of this.thinkingListeners) {
      listener(info)
    }
  }

  private handleStdout(line: string): void {
    const event = parseEngineOutput(line)
    if (event.type === 'ok') {
      if (this.pendingOk) {
        const pending = this.pendingOk
        this.pendingOk = null
        if (pending.timer) clearTimeout(pending.timer)
        pending.resolve()
      }
      return
    }

    if (event.type === 'info') {
      if (this.pendingMove) {
        this.pendingMove.info = { ...this.pendingMove.info, ...event.info }
      }
      this.emitThinking(event.info)
      return
    }

    if (event.type === 'message') {
      const info: EngineThinkingInfo = { message: event.text }
      if (this.pendingMove) {
        this.pendingMove.info = { ...this.pendingMove.info, ...info }
      }
      this.emitThinking(info)
      return
    }

    if (event.type === 'move') {
      if (this.pendingMove) {
        const pending = this.pendingMove
        this.pendingMove = null
        if (pending.timer) clearTimeout(pending.timer)
        pending.resolve({ coord: event.coord, info: pending.info })
      }
      return
    }

    if (event.type === 'error') {
      this.rejectPending(new Error(event.message))
    }
  }

  private rejectPending(err: Error): void {
    if (this.pendingOk) {
      const pending = this.pendingOk
      this.pendingOk = null
      if (pending.timer) clearTimeout(pending.timer)
      pending.reject(err)
    }
    if (this.pendingMove) {
      const pending = this.pendingMove
      this.pendingMove = null
      if (pending.timer) clearTimeout(pending.timer)
      pending.reject(err)
    }
  }

  async start(boardSize: number = this.config.boardSize): Promise<void> {
    this.config.boardSize = boardSize
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingOk) {
          this.pendingOk = null
          reject(new Error('Timed out waiting for START OK from Rapfi'))
        }
      }, 10000)

      this.pendingOk = { resolve, reject, timer }
      this.sendRaw(cmdStart(boardSize))
    })
  }

  configure(options: EngineConfigureOptions): void {
    if (options.rule) {
      this.config.rule = options.rule
      this.sendRaw(cmdRule(options.rule))
    }
    if (typeof options.timeoutTurnMs === 'number') {
      this.config.timeoutTurnMs = options.timeoutTurnMs
      this.sendRaw(cmdInfo('timeout_turn', Math.max(100, Math.round(options.timeoutTurnMs))))
    }
    if (typeof options.timeoutMatchMs === 'number') {
      this.config.timeoutMatchMs = options.timeoutMatchMs
      this.sendRaw(cmdInfo('timeout_match', Math.max(1000, Math.round(options.timeoutMatchMs))))
    }
    if (typeof options.threadNum === 'number' && options.threadNum > 0) {
      this.sendRaw(cmdInfo('thread_num', Math.round(options.threadNum)))
    }
  }

  private requestMove(command: string): Promise<EngineMoveResult> {
    this.rejectPending(new Error('Superseded by a new engine move request'))
    const timeoutMs = Math.max(this.config.timeoutTurnMs + 8000, 12000)

    return new Promise<EngineMoveResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingMove) {
          this.pendingMove = null
          reject(new Error(`Rapfi move request timed out after ${timeoutMs}ms`))
        }
      }, timeoutMs)

      this.pendingMove = { resolve, reject, info: {}, timer }
      this.sendRaw(command)
    })
  }

  begin(): Promise<EngineMoveResult> {
    return this.requestMove(cmdBegin())
  }

  turn(opponentMove: Coord): Promise<EngineMoveResult> {
    return this.requestMove(cmdTurn(opponentMove.x, opponentMove.y))
  }

  board(moves: readonly Move[], aiStone: PlayerStone): Promise<EngineMoveResult> {
    return this.requestMove(cmdBoard(moves, aiStone))
  }

  async stop(): Promise<void> {
    if (!this.worker) {
      return
    }
    if (this.variant === 'multi') {
      this.sendRaw(cmdStop())
      return
    }
    // Single-threaded WASM runs synchronously inside the worker; restart worker to abort.
    this.rejectPending(new Error('Engine thinking stopped'))
    await this.spawnWorker()
    await this.start(this.config.boardSize)
    this.configure({
      rule: this.config.rule,
      timeoutTurnMs: this.config.timeoutTurnMs,
      timeoutMatchMs: this.config.timeoutMatchMs,
    })
  }

  private terminateWorker(): void {
    if (this.worker) {
      try {
        this.worker.terminate()
      } catch {
        // Ignore terminate errors.
      }
      this.worker = null
    }
  }

  dispose(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    if (this.worker) {
      try {
        this.sendRaw(cmdEnd())
      } catch {
        // Ignore send errors on teardown.
      }
    }
    this.rejectPending(new Error('RapfiWasmAdapter disposed'))
    this.terminateWorker()
    this.thinkingListeners.clear()
  }
}
