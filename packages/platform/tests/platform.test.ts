import { describe, expect, it } from 'vitest'
import { BrowserStorage, MemoryStorage, createStorage, detectRuntime } from '../src/index'

function createFakeStorage(options?: { throwOnSet?: boolean }): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear() {
      data.clear()
    },
    getItem(key: string) {
      return data.get(key) ?? null
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null
    },
    removeItem(key: string) {
      data.delete(key)
    },
    setItem(key: string, value: string) {
      if (options?.throwOnSet) {
        throw new Error('QuotaExceededError')
      }
      data.set(key, value)
    },
  }
}

describe('detectRuntime', () => {
  it('detects plain web environment', () => {
    const cap = detectRuntime({
      navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      SharedArrayBuffer: undefined,
      crossOriginIsolated: false,
      WebAssembly: {},
    })
    expect(cap).toEqual({
      platform: 'web',
      isTauri: false,
      sharedArrayBuffer: false,
      crossOriginIsolated: false,
      wasmSupported: true,
    })
  })

  it('detects Tauri desktop with SharedArrayBuffer enabled', () => {
    const cap = detectRuntime({
      __TAURI_INTERNALS__: {},
      navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      SharedArrayBuffer: function FakeSAB() {},
      crossOriginIsolated: true,
      WebAssembly: {},
    })
    expect(cap.platform).toBe('desktop')
    expect(cap.isTauri).toBe(true)
    expect(cap.sharedArrayBuffer).toBe(true)
    expect(cap.crossOriginIsolated).toBe(true)
  })

  it('detects Tauri mobile for Android and iOS user agents', () => {
    for (const ua of [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    ]) {
      const cap = detectRuntime({
        __TAURI__: {},
        navigator: { userAgent: ua },
        WebAssembly: {},
      })
      expect(cap.platform).toBe('mobile')
      expect(cap.isTauri).toBe(true)
    }
  })
})

describe('storage adapters', () => {
  it('supports CRUD in MemoryStorage', () => {
    const storage = new MemoryStorage()
    expect(storage.get('rule')).toBeNull()
    expect(storage.set('rule', { name: 'renju' })).toBe(true)
    expect(storage.get<{ name: string }>('rule')).toEqual({ name: 'renju' })
    storage.remove('rule')
    expect(storage.get('rule')).toBeNull()
    storage.set('a', 1)
    storage.clear()
    expect(storage.get('a')).toBeNull()
  })

  it('namespaces BrowserStorage, handles corrupt JSON, and isolates clear()', () => {
    const backend = createFakeStorage()
    backend.setItem('other:key', '"keep"')
    backend.setItem('gomoku:broken', '{bad-json')

    const storage = new BrowserStorage(backend)
    expect(storage.get('broken')).toBeNull()
    expect(storage.set('mode', 'pve')).toBe(true)
    expect(backend.getItem('gomoku:mode')).toBe('"pve"')
    expect(storage.get<string>('mode')).toBe('pve')

    storage.clear()
    expect(storage.get('mode')).toBeNull()
    expect(backend.getItem('other:key')).toBe('"keep"')
  })

  it('handles quota errors gracefully and falls back to MemoryStorage when null', () => {
    const throwing = createFakeStorage({ throwOnSet: true })
    const storage = createStorage(throwing)
    expect(storage.set('x', 1)).toBe(false)

    const fallback = createStorage(null)
    expect(fallback).toBeInstanceOf(MemoryStorage)
    expect(fallback.set('k', 'v')).toBe(true)
    expect(fallback.get<string>('k')).toBe('v')
  })
})
