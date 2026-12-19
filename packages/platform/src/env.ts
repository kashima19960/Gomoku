export type PlatformTarget = "web" | "desktop" | "mobile";

export interface RuntimeInfo {
  target: PlatformTarget;
  isTauri: boolean;
  isTouch: boolean;
  supportsSharedArrayBuffer: boolean;
  supportsWasmSimd: boolean;
}

export interface RuntimeProbeEnv {
  hasTauriInternals?: boolean;
  userAgent?: string;
  maxTouchPoints?: number;
  crossOriginIsolated?: boolean;
  hasSharedArrayBuffer?: boolean;
}

/**
 * Minimal valid WASM binary using a v128.const SIMD instruction to probe SIMD128 support.
 */
const WASM_SIMD_PROBE_BYTES = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);

export function detectWasmSimd(): boolean {
  try {
    if (typeof WebAssembly === "undefined" || typeof WebAssembly.validate !== "function") {
      return false;
    }
    return WebAssembly.validate(WASM_SIMD_PROBE_BYTES);
  } catch {
    return false;
  }
}

export function detectRuntime(probe?: RuntimeProbeEnv): RuntimeInfo {
  const g = globalThis as Record<string, unknown>;
  const nav = typeof navigator !== "undefined" ? navigator : undefined;

  const isTauri = probe?.hasTauriInternals ?? ("__TAURI_INTERNALS__" in g || "__TAURI__" in g);
  const userAgent = probe?.userAgent ?? nav?.userAgent ?? "";
  const maxTouchPoints = probe?.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;

  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
  const isTouch = maxTouchPoints > 0 || isMobileUA;

  let target: PlatformTarget = "web";
  if (isTauri) {
    target = isMobileUA ? "mobile" : "desktop";
  } else if (isMobileUA) {
    target = "mobile";
  }

  const crossOriginIsolated =
    probe?.crossOriginIsolated ??
    (typeof g.crossOriginIsolated === "boolean" && g.crossOriginIsolated);
  const hasSharedArrayBuffer =
    probe?.hasSharedArrayBuffer ?? typeof g.SharedArrayBuffer !== "undefined";

  return {
    target,
    isTauri,
    isTouch,
    supportsSharedArrayBuffer: Boolean(crossOriginIsolated && hasSharedArrayBuffer),
    supportsWasmSimd: detectWasmSimd(),
  };
}
