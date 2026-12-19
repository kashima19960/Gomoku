export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

export function createSafeStorage(backend?: KeyValueStorage | null): KeyValueStorage {
  const fallback = createMemoryStorage();
  const target =
    backend !== undefined
      ? backend
      : typeof globalThis.localStorage !== "undefined"
        ? globalThis.localStorage
        : null;

  if (!target) {
    return fallback;
  }

  return {
    getItem(key: string): string | null {
      try {
        return target.getItem(key);
      } catch {
        return fallback.getItem(key);
      }
    },
    setItem(key: string, value: string): void {
      try {
        target.setItem(key, value);
      } catch {
        fallback.setItem(key, value);
      }
    },
    removeItem(key: string): void {
      try {
        target.removeItem(key);
      } catch {
        fallback.removeItem(key);
      }
    },
  };
}
