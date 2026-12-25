import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearOpenRouterVerifier,
  loadOpenRouterVerifier,
  saveOpenRouterVerifier,
  STORAGE_KEYS,
} from '../storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('storage PKCE verifier handling', () => {
  const originalWindow = globalThis.window;
  let mockLocalStorage: Storage;
  let mockSessionStorage: Storage;

  beforeEach(() => {
    mockLocalStorage = createMemoryStorage();
    mockSessionStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: mockLocalStorage,
        sessionStorage: mockSessionStorage,
      },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it('stores OpenRouter PKCE verifier strictly in sessionStorage and never duplicates to localStorage', () => {
    saveOpenRouterVerifier('pkce-secret-verifier-abc123');

    expect(mockSessionStorage.getItem(STORAGE_KEYS.openRouterVerifier)).toBe(
      'pkce-secret-verifier-abc123',
    );
    expect(mockLocalStorage.getItem(STORAGE_KEYS.openRouterVerifier)).toBeNull();
    expect(loadOpenRouterVerifier()).toBe('pkce-secret-verifier-abc123');
  });

  it('does not read PKCE verifier from persistent localStorage', () => {
    mockLocalStorage.setItem(
      STORAGE_KEYS.openRouterVerifier,
      'legacy-localstorage-verifier',
    );

    expect(loadOpenRouterVerifier()).toBeNull();
  });

  it('clears PKCE verifier from sessionStorage and purges any legacy localStorage entry', () => {
    mockSessionStorage.setItem(STORAGE_KEYS.openRouterVerifier, 'session-verifier');
    mockLocalStorage.setItem(STORAGE_KEYS.openRouterVerifier, 'legacy-verifier');

    clearOpenRouterVerifier();

    expect(mockSessionStorage.getItem(STORAGE_KEYS.openRouterVerifier)).toBeNull();
    expect(mockLocalStorage.getItem(STORAGE_KEYS.openRouterVerifier)).toBeNull();
    expect(loadOpenRouterVerifier()).toBeNull();
  });

  it('does not fall back to localStorage when sessionStorage throws', () => {
    const brokenSessionStorage: Storage = {
      ...createMemoryStorage(),
      setItem() {
        throw new Error('QuotaExceededError');
      },
      getItem() {
        throw new Error('SecurityError');
      },
    };

    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: mockLocalStorage,
        sessionStorage: brokenSessionStorage,
      },
      configurable: true,
      writable: true,
    });

    expect(() => saveOpenRouterVerifier('pkce-secret-xyz')).not.toThrow();
    expect(mockLocalStorage.getItem(STORAGE_KEYS.openRouterVerifier)).toBeNull();
    expect(loadOpenRouterVerifier()).toBeNull();
  });
});
