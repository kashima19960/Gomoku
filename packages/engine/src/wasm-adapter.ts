import type { EngineTransport, IGomokuEngine } from "./interface";
import {
  formatBoardCommand,
  formatDifficultyCommands,
  formatRuleInfoCommand,
  formatStartCommand,
  parseGomocupLine,
} from "./protocol";
import {
  DIFFICULTY_PROFILES,
  type EngineStatus,
  type EngineThinkingInfo,
  type ThinkRequest,
  type ThinkResult,
} from "./types";

export interface RapfiWasmEngineOptions {
  /** Base path to the directory containing rapfi-single.js/wasm/data */
  assetBaseUrl?: string;
  /** Optional custom transport factory (primarily for unit tests) */
  createTransport?: () => EngineTransport;
  /** Hard safety timeout added on top of difficulty timeoutTurnMs */
  safetyTimeoutBufferMs?: number;
}

interface PendingSearch {
  resolve: (result: ThinkResult) => void;
  reject: (reason: Error) => void;
  startedAt: number;
  info: EngineThinkingInfo;
  onProgress?: (info: EngineThinkingInfo) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Default Web Worker transport loading `rapfi-single.js` directly as a classic Worker.
 * Works uniformly across Web (with or without COOP/COEP), Tauri Desktop, and Tauri Mobile
 * without ever blocking the UI main thread.
 */
export function createBrowserRapfiWorkerTransport(
  assetBaseUrl = "/engines/rapfi",
): EngineTransport {
  const normalizedBase = assetBaseUrl.endsWith("/") ? assetBaseUrl.slice(0, -1) : assetBaseUrl;
  const workerUrl = `${normalizedBase}/rapfi-single.js`;
  const worker = new Worker(workerUrl);

  let stdoutHandler: ((line: string) => void) | null = null;
  let stderrHandler: ((line: string) => void) | null = null;
  let readyHandler: (() => void) | null = null;
  let errorHandler: ((error: Error) => void) | null = null;

  worker.onmessage = (
    event: MessageEvent<{ ready?: boolean; output?: string; error?: string }>,
  ) => {
    const payload = event.data;
    if (!payload) return;
    if (payload.ready) {
      readyHandler?.();
      return;
    }
    if (typeof payload.output === "string") {
      stdoutHandler?.(payload.output);
      return;
    }
    if (typeof payload.error === "string") {
      stderrHandler?.(payload.error);
    }
  };

  worker.onerror = (event: ErrorEvent) => {
    errorHandler?.(new Error(event.message || "Rapfi Web Worker crashed"));
  };

  return {
    sendCommand(command: string) {
      worker.postMessage(command);
    },
    onStdout(handler) {
      stdoutHandler = handler;
    },
    onStderr(handler) {
      stderrHandler = handler;
    },
    onReady(handler) {
      readyHandler = handler;
    },
    onError(handler) {
      errorHandler = handler;
    },
    terminate() {
      worker.terminate();
    },
  };
}

export class RapfiWasmEngine implements IGomokuEngine {
  private readonly assetBaseUrl: string;
  private readonly createTransportFn: () => EngineTransport;
  private readonly safetyTimeoutBufferMs: number;

  private transport: EngineTransport | null = null;
  private initPromise: Promise<void> | null = null;
  private initializedBoardSize: number | null = null;
  private pendingSearch: PendingSearch | null = null;

  private status: EngineStatus = {
    ready: false,
    thinking: false,
    backend: "rapfi-wasm-single",
    loadingProgress: 0,
    error: null,
  };

  constructor(options: RapfiWasmEngineOptions = {}) {
    this.assetBaseUrl = options.assetBaseUrl ?? "/engines/rapfi";
    this.createTransportFn =
      options.createTransport ?? (() => createBrowserRapfiWorkerTransport(this.assetBaseUrl));
    this.safetyTimeoutBufferMs = options.safetyTimeoutBufferMs ?? 10000;
  }

  public getStatus(): EngineStatus {
    return { ...this.status };
  }

  public async init(): Promise<void> {
    if (this.status.ready && this.transport) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.status = {
      ...this.status,
      ready: false,
      loadingProgress: 0.1,
      error: null,
    };

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        const transport = this.createTransportFn();
        this.transport = transport;
        this.initializedBoardSize = null;

        let settled = false;
        const initTimeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            const err = new Error("Rapfi WASM engine initialization timed out.");
            this.status = { ...this.status, ready: false, error: err.message };
            this.initPromise = null;
            reject(err);
          }
        }, 25000);

        transport.onReady(() => {
          if (!settled) {
            settled = true;
            clearTimeout(initTimeout);
            this.status = {
              ...this.status,
              ready: true,
              loadingProgress: 1,
              error: null,
            };
            resolve();
          }
        });

        transport.onError((err) => {
          this.status = {
            ...this.status,
            ready: false,
            thinking: false,
            error: err.message,
          };
          if (!settled) {
            settled = true;
            clearTimeout(initTimeout);
            this.initPromise = null;
            reject(err);
          }
          if (this.pendingSearch) {
            const pending = this.pendingSearch;
            this.pendingSearch = null;
            clearTimeout(pending.timer);
            pending.reject(err);
          }
        });

        transport.onStderr((line) => {
          if (this.pendingSearch) {
            this.pendingSearch.info.message = line;
            this.pendingSearch.onProgress?.({ ...this.pendingSearch.info });
          }
        });

        transport.onStdout((line) => {
          this.handleStdoutLine(line);
        });
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        this.status = { ...this.status, ready: false, error: error.message };
        this.initPromise = null;
        reject(error);
      }
    });

    return this.initPromise;
  }

  public async think(request: ThinkRequest): Promise<ThinkResult> {
    if (!this.status.ready || !this.transport) {
      await this.init();
    }
    const transport = this.transport;
    if (!transport) {
      throw new Error("Rapfi engine transport is unavailable.");
    }

    if (this.pendingSearch) {
      this.stop();
      // Re-init after worker termination for single-threaded worker stop
      await this.init();
    }

    const activeTransport = this.transport;
    if (!activeTransport) {
      throw new Error("Rapfi engine transport failed to restart.");
    }

    const profile = DIFFICULTY_PROFILES[request.difficulty];
    const startedAt = Date.now();
    this.status = { ...this.status, thinking: true, error: null };

    return new Promise<ThinkResult>((resolve, reject) => {
      const hardTimeoutMs = profile.timeoutTurnMs + this.safetyTimeoutBufferMs;
      const timer = setTimeout(() => {
        if (this.pendingSearch) {
          this.pendingSearch = null;
          this.status = { ...this.status, thinking: false, error: "Rapfi search timed out" };
          // Restart worker cleanly so subsequent moves aren't wedged
          this.resetTransport();
          reject(new Error("Rapfi search timed out."));
        }
      }, hardTimeoutMs);

      this.pendingSearch = {
        resolve,
        reject,
        startedAt,
        info: {},
        onProgress: request.onProgress,
        timer,
      };

      // Always reset engine board with START when starting a fresh empty game (prevents "Board is not empty." on BEGIN)
      if (this.initializedBoardSize !== request.boardSize || request.history.length === 0) {
        activeTransport.sendCommand(formatStartCommand(request.boardSize));
        this.initializedBoardSize = request.boardSize;
      }

      activeTransport.sendCommand(formatRuleInfoCommand(request.rule));
      for (const cmd of formatDifficultyCommands(profile)) {
        activeTransport.sendCommand(cmd);
      }
      activeTransport.sendCommand(formatBoardCommand(request.history, request.aiColor));
    });
  }

  public stop(): void {
    if (this.pendingSearch) {
      const pending = this.pendingSearch;
      this.pendingSearch = null;
      clearTimeout(pending.timer);
      this.status = { ...this.status, thinking: false };
      pending.reject(new Error("Search cancelled."));
    }
    // Single-threaded WASM runs synchronously inside the worker turn, so terminating
    // guarantees instant cancellation without waiting for search completion.
    this.resetTransport();
  }

  public dispose(): void {
    if (this.pendingSearch) {
      const pending = this.pendingSearch;
      this.pendingSearch = null;
      clearTimeout(pending.timer);
      pending.reject(new Error("Engine disposed."));
    }
    this.resetTransport();
  }

  private resetTransport(): void {
    if (this.transport) {
      this.transport.terminate();
      this.transport = null;
    }
    this.initPromise = null;
    this.initializedBoardSize = null;
    this.status = {
      ...this.status,
      ready: false,
      thinking: false,
      loadingProgress: 0,
    };
  }

  private handleStdoutLine(rawLine: string): void {
    const parsed = parseGomocupLine(rawLine);
    const pending = this.pendingSearch;
    if (!pending) {
      return;
    }

    switch (parsed.kind) {
      case "ok":
        return;
      case "info":
        Object.assign(pending.info, parsed.parsed);
        pending.onProgress?.({ ...pending.info });
        return;
      case "message":
        pending.info.message = parsed.text;
        pending.onProgress?.({ ...pending.info });
        return;
      case "error": {
        this.pendingSearch = null;
        clearTimeout(pending.timer);
        this.status = { ...this.status, thinking: false, error: parsed.text };
        pending.reject(new Error(`Rapfi error: ${parsed.text}`));
        return;
      }
      case "move": {
        this.pendingSearch = null;
        clearTimeout(pending.timer);
        this.status = { ...this.status, thinking: false, error: null };
        pending.resolve({
          move: parsed.coord,
          info: { ...pending.info },
          elapsedMs: Date.now() - pending.startedAt,
        });
        return;
      }
      case "unknown":
        return;
    }
  }
}
