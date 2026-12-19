import { describe, expect, it } from "vitest";
import {
  type KeyValueStorage,
  createMemoryStorage,
  createSafeStorage,
  detectRuntime,
  resolveTheme,
} from "../src";

describe("@gomoku/platform", () => {
  it("detects web, desktop (Tauri), and mobile runtimes accurately", () => {
    const webEnv = detectRuntime({
      hasTauriInternals: false,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      maxTouchPoints: 0,
      crossOriginIsolated: true,
      hasSharedArrayBuffer: true,
    });
    expect(webEnv.target).toBe("web");
    expect(webEnv.isTauri).toBe(false);
    expect(webEnv.supportsSharedArrayBuffer).toBe(true);

    const desktopTauri = detectRuntime({
      hasTauriInternals: true,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      maxTouchPoints: 0,
      crossOriginIsolated: false,
      hasSharedArrayBuffer: true,
    });
    expect(desktopTauri.target).toBe("desktop");
    expect(desktopTauri.isTauri).toBe(true);
    expect(desktopTauri.supportsSharedArrayBuffer).toBe(false);

    const mobileTauri = detectRuntime({
      hasTauriInternals: true,
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
      maxTouchPoints: 5,
      crossOriginIsolated: false,
      hasSharedArrayBuffer: false,
    });
    expect(mobileTauri.target).toBe("mobile");
    expect(mobileTauri.isTouch).toBe(true);
  });

  it("resolves theme preferences with system fallback", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("handles safe storage and gracefully falls back when backend throws", () => {
    const mem = createMemoryStorage();
    mem.setItem("theme", "dark");
    expect(mem.getItem("theme")).toBe("dark");
    mem.removeItem("theme");
    expect(mem.getItem("theme")).toBeNull();

    const brokenBackend: KeyValueStorage = {
      getItem() {
        throw new Error("QuotaExceededError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
      removeItem() {
        throw new Error("QuotaExceededError");
      },
    };

    const safe = createSafeStorage(brokenBackend);
    safe.setItem("key", "value");
    expect(safe.getItem("key")).toBe("value");
    safe.removeItem("key");
    expect(safe.getItem("key")).toBeNull();
  });
});
