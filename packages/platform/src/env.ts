export type PlatformTarget = 'web' | 'desktop' | 'mobile'

export interface RuntimeCapabilities {
  platform: PlatformTarget
  isTauri: boolean
  sharedArrayBuffer: boolean
  crossOriginIsolated: boolean
  wasmSupported: boolean
}

export interface RuntimeEnvironmentLike {
  __TAURI_INTERNALS__?: unknown
  __TAURI__?: unknown
  navigator?: { userAgent?: string }
  SharedArrayBuffer?: unknown
  crossOriginIsolated?: boolean
  WebAssembly?: unknown
}

const MOBILE_UA_PATTERN = /Android|iPhone|iPad|iPod/i

export function detectRuntime(env?: RuntimeEnvironmentLike): RuntimeCapabilities {
  const g = (env ?? globalThis) as RuntimeEnvironmentLike
  const isTauri = '__TAURI_INTERNALS__' in g || '__TAURI__' in g
  const userAgent = g.navigator?.userAgent ?? ''
  const isMobileUa = MOBILE_UA_PATTERN.test(userAgent)

  let platform: PlatformTarget = 'web'
  if (isTauri) {
    platform = isMobileUa ? 'mobile' : 'desktop'
  }

  return {
    platform,
    isTauri,
    sharedArrayBuffer: typeof g.SharedArrayBuffer === 'function',
    crossOriginIsolated: Boolean(g.crossOriginIsolated),
    wasmSupported: typeof g.WebAssembly === 'object' && g.WebAssembly !== null,
  }
}
