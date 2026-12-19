import type { EngineStatus, ThinkRequest, ThinkResult } from "./types";

export interface IGomokuEngine {
  init(): Promise<void>;
  getStatus(): EngineStatus;
  think(request: ThinkRequest): Promise<ThinkResult>;
  stop(): void;
  dispose(): void;
}

export interface EngineTransport {
  sendCommand(command: string): void;
  onStdout(handler: (line: string) => void): void;
  onStderr(handler: (line: string) => void): void;
  onReady(handler: () => void): void;
  onError(handler: (error: Error) => void): void;
  onProgress?(handler: (progress: number) => void): void;
  terminate(): void;
}
