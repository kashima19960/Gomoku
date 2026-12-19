import type { IGomokuEngine } from "./interface";
import type { EngineStatus, ThinkRequest, ThinkResult } from "./types";

/**
 * Reserved adapter for future native desktop Tauri Sidecar Rapfi binary execution.
 * Currently, all three platforms (Web, Desktop, Mobile) use the bundled Rapfi WASM adapter.
 */
export class RapfiNativeSidecarEngine implements IGomokuEngine {
  private status: EngineStatus = {
    ready: false,
    thinking: false,
    backend: "rapfi-native-sidecar",
    loadingProgress: 0,
    error:
      "Native sidecar backend is reserved for future desktop optimization; use RapfiWasmEngine.",
  };

  public async init(): Promise<void> {
    throw new Error(this.status.error ?? "Native sidecar backend not configured.");
  }

  public getStatus(): EngineStatus {
    return { ...this.status };
  }

  public async think(_request: ThinkRequest): Promise<ThinkResult> {
    throw new Error(this.status.error ?? "Native sidecar backend not configured.");
  }

  public stop(): void {
    // no-op
  }

  public dispose(): void {
    // no-op
  }
}
