import {
  DEFAULT_SETTINGS,
  INITIAL_THREADS,
  SEED_PLACES,
} from '../data/seedData';
import type {
  AiProviderKey,
  AppSettings,
  DateThread,
  FontPairingKey,
  Place,
  SocialSourceKey,
  ThemeKey,
} from '../types';

export const STORAGE_KEYS = {
  settings: 'you_and_me.v1.settings',
  threads: 'you_and_me.v1.threads',
  savedPlaceIds: 'you_and_me.v1.saved_place_ids',
  visitedStampIds: 'you_and_me.v1.visited_stamp_ids',
  customPlaces: 'you_and_me.v1.custom_places',
  openRouterVerifier: 'you_and_me.v1.openrouter_pkce_verifier',
} as const;

const VALID_THEMES: ThemeKey[] = ['patisserie', 'peach', 'lavender'];
const VALID_FONTS: FontPairingKey[] = ['quicksand', 'fredoka', 'mplus'];
const VALID_PROVIDERS: AiProviderKey[] = [
  'demo',
  'gemini',
  'openrouter',
  'openai',
  'anthropic',
  'ollama',
];
const SOCIAL_KEYS: SocialSourceKey[] = [
  'maps',
  'xhs',
  'tiktok',
  'instagram',
  'facebook',
];

function getStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    const probeKey = '__ynm_probe__';
    store.setItem(probeKey, '1');
    store.removeItem(probeKey);
    return store;
  } catch {
    return null;
  }
}

function readJson<T>(key: string): T | null {
  const store = getStorage('local');
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const store = getStorage('local');
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode write errors gracefully.
  }
}

export function loadSettings(): AppSettings {
  const stored = readJson<Partial<AppSettings>>(STORAGE_KEYS.settings);
  if (!stored || typeof stored !== 'object') {
    return structuredCloneSafe(DEFAULT_SETTINGS);
  }

  const theme: ThemeKey = VALID_THEMES.includes(stored.theme as ThemeKey)
    ? (stored.theme as ThemeKey)
    : DEFAULT_SETTINGS.theme;

  const fontPairing: FontPairingKey = VALID_FONTS.includes(
    stored.fontPairing as FontPairingKey,
  )
    ? (stored.fontPairing as FontPairingKey)
    : DEFAULT_SETTINGS.fontPairing;

  const activeProvider: AiProviderKey = VALID_PROVIDERS.includes(
    stored.activeProvider as AiProviderKey,
  )
    ? (stored.activeProvider as AiProviderKey)
    : DEFAULT_SETTINGS.activeProvider;

  const enabledSocialApps: Record<SocialSourceKey, boolean> = {
    ...DEFAULT_SETTINGS.enabledSocialApps,
  };
  if (stored.enabledSocialApps && typeof stored.enabledSocialApps === 'object') {
    for (const key of SOCIAL_KEYS) {
      if (typeof stored.enabledSocialApps[key] === 'boolean') {
        enabledSocialApps[key] = stored.enabledSocialApps[key];
      }
    }
  }

  const providerKeys: Partial<Record<AiProviderKey, string>> = {};
  if (stored.providerKeys && typeof stored.providerKeys === 'object') {
    for (const provider of VALID_PROVIDERS) {
      const value = stored.providerKeys[provider];
      if (typeof value === 'string') {
        providerKeys[provider] = value;
      }
    }
  }

  const providerModels: Record<AiProviderKey, string> = {
    ...DEFAULT_SETTINGS.providerModels,
  };
  if (stored.providerModels && typeof stored.providerModels === 'object') {
    for (const provider of VALID_PROVIDERS) {
      const value = stored.providerModels[provider];
      if (typeof value === 'string' && value.trim().length > 0) {
        providerModels[provider] = value.trim();
      }
    }
  }

  return {
    theme,
    fontPairing,
    enabledSocialApps,
    activeProvider,
    providerKeys,
    providerModels,
    ollamaUrl:
      typeof stored.ollamaUrl === 'string' && stored.ollamaUrl.trim().length > 0
        ? stored.ollamaUrl.trim()
        : DEFAULT_SETTINGS.ollamaUrl,
    allowGuestAiPrompts:
      typeof stored.allowGuestAiPrompts === 'boolean'
        ? stored.allowGuestAiPrompts
        : DEFAULT_SETTINGS.allowGuestAiPrompts,
    dietaryNotes:
      typeof stored.dietaryNotes === 'string'
        ? stored.dietaryNotes
        : DEFAULT_SETTINGS.dietaryNotes,
    maxBudget:
      stored.maxBudget === '$' ||
      stored.maxBudget === '$$' ||
      stored.maxBudget === '$$$' ||
      stored.maxBudget === '$$$$'
        ? stored.maxBudget
        : DEFAULT_SETTINGS.maxBudget,
  };
}

export function saveSettings(settings: AppSettings): void {
  writeJson(STORAGE_KEYS.settings, settings);
}

export function loadThreads(): DateThread[] {
  const stored = readJson<DateThread[]>(STORAGE_KEYS.threads);
  if (!Array.isArray(stored) || stored.length === 0) {
    return structuredCloneSafe(INITIAL_THREADS);
  }
  const valid = stored.filter(
    (t): t is DateThread =>
      Boolean(t) &&
      typeof t.id === 'string' &&
      typeof t.title === 'string' &&
      Array.isArray(t.messages),
  );
  return valid.length > 0 ? valid : structuredCloneSafe(INITIAL_THREADS);
}

export function saveThreads(threads: DateThread[]): void {
  writeJson(STORAGE_KEYS.threads, threads);
}

export function loadSavedPlaceIds(): string[] {
  const stored = readJson<string[]>(STORAGE_KEYS.savedPlaceIds);
  if (!Array.isArray(stored)) {
    return SEED_PLACES.filter((place) => place.saved).map((place) => place.id);
  }
  return Array.from(new Set(stored.filter((id) => typeof id === 'string')));
}

export function saveSavedPlaceIds(ids: string[]): void {
  writeJson(STORAGE_KEYS.savedPlaceIds, Array.from(new Set(ids)));
}

export function loadVisitedStampIds(): string[] {
  const stored = readJson<string[]>(STORAGE_KEYS.visitedStampIds);
  if (!Array.isArray(stored)) {
    return SEED_PLACES.filter((place) => place.visitedStamp).map(
      (place) => place.id,
    );
  }
  return Array.from(new Set(stored.filter((id) => typeof id === 'string')));
}

export function saveVisitedStampIds(ids: string[]): void {
  writeJson(STORAGE_KEYS.visitedStampIds, Array.from(new Set(ids)));
}

export function loadCustomPlaces(): Place[] {
  const stored = readJson<Place[]>(STORAGE_KEYS.customPlaces);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (p): p is Place =>
      Boolean(p) &&
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.lat === 'number' &&
      typeof p.lng === 'number',
  );
}

export function saveCustomPlaces(places: Place[]): void {
  const deduped = new Map<string, Place>();
  for (const place of places) {
    if (place && typeof place.id === 'string') {
      deduped.set(place.id, place);
    }
  }
  writeJson(STORAGE_KEYS.customPlaces, Array.from(deduped.values()));
}

export function saveOpenRouterVerifier(verifier: string): void {
  const session = getStorage('session');
  if (session) {
    try {
      session.setItem(STORAGE_KEYS.openRouterVerifier, verifier);
    } catch {
      // Fall through to localStorage
    }
  }
  const local = getStorage('local');
  if (local) {
    try {
      local.setItem(STORAGE_KEYS.openRouterVerifier, verifier);
    } catch {
      // Ignore storage errors
    }
  }
}

export function loadOpenRouterVerifier(): string | null {
  const session = getStorage('session');
  if (session) {
    try {
      const value = session.getItem(STORAGE_KEYS.openRouterVerifier);
      if (value) return value;
    } catch {
      // Fall through to localStorage
    }
  }
  const local = getStorage('local');
  if (local) {
    try {
      return local.getItem(STORAGE_KEYS.openRouterVerifier);
    } catch {
      return null;
    }
  }
  return null;
}

export function clearOpenRouterVerifier(): void {
  const session = getStorage('session');
  try {
    session?.removeItem(STORAGE_KEYS.openRouterVerifier);
  } catch {
    // Ignore
  }
  const local = getStorage('local');
  try {
    local?.removeItem(STORAGE_KEYS.openRouterVerifier);
  } catch {
    // Ignore
  }
}

export function resetWorkspaceStorage(): void {
  const local = getStorage('local');
  if (local) {
    for (const key of Object.values(STORAGE_KEYS)) {
      try {
        local.removeItem(key);
      } catch {
        // Ignore
      }
    }
  }
  clearOpenRouterVerifier();
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
