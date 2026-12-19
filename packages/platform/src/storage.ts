export interface IKeyValueStorage {
  get<T>(key: string): T | null
  set<T>(key: string, value: T): boolean
  remove(key: string): void
  clear(): void
}

const DEFAULT_PREFIX = 'gomoku:'

export class MemoryStorage implements IKeyValueStorage {
  private readonly store = new Map<string, string>()

  get<T>(key: string): T | null {
    const raw = this.store.get(key)
    if (raw === undefined) {
      return null
    }
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  set<T>(key: string, value: T): boolean {
    try {
      this.store.set(key, JSON.stringify(value))
      return true
    } catch {
      return false
    }
  }

  remove(key: string): void {
    this.store.delete(key)
  }

  clear(): void {
    this.store.clear()
  }
}

export class BrowserStorage implements IKeyValueStorage {
  private readonly backend: Storage
  private readonly prefix: string

  constructor(backend: Storage, prefix: string = DEFAULT_PREFIX) {
    this.backend = backend
    this.prefix = prefix
  }

  private fullKey(key: string): string {
    return `${this.prefix}${key}`
  }

  get<T>(key: string): T | null {
    try {
      const raw = this.backend.getItem(this.fullKey(key))
      if (raw === null) {
        return null
      }
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  set<T>(key: string, value: T): boolean {
    try {
      this.backend.setItem(this.fullKey(key), JSON.stringify(value))
      return true
    } catch {
      return false
    }
  }

  remove(key: string): void {
    try {
      this.backend.removeItem(this.fullKey(key))
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }

  clear(): void {
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < this.backend.length; i++) {
        const key = this.backend.key(i)
        if (key?.startsWith(this.prefix)) {
          keysToRemove.push(key)
        }
      }
      for (const key of keysToRemove) {
        this.backend.removeItem(key)
      }
    } catch {
      // Ignore storage access errors in restricted webviews.
    }
  }
}

export function createStorage(
  backend?: Storage | null,
  prefix: string = DEFAULT_PREFIX,
): IKeyValueStorage {
  if (backend) {
    return new BrowserStorage(backend, prefix)
  }
  if (backend === null) {
    return new MemoryStorage()
  }
  try {
    const candidate = (globalThis as { localStorage?: Storage }).localStorage
    if (candidate) {
      return new BrowserStorage(candidate, prefix)
    }
  } catch {
    // Accessing localStorage can throw in sandboxed iframes or privacy modes.
  }
  return new MemoryStorage()
}
