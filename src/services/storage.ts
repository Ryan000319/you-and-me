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

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export const STORAGE_KEYS = {
  settings: 'you_and_me.v1.settings',
  threads: 'you_and_me.v1.threads',
  savedPlaceIds: 'you_and_me.v1.saved_place_ids',
  visitedStampIds: 'you_and_me.v1.visited_stamp_ids',
  customPlaces: 'you_and_me.v1.custom_places',
  openRouterVerifier: 'you_and_me.v1.openrouter_pkce_verifier',
  firebaseConfig: 'you_and_me.v1.firebase_config',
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

  const RETIRED_MODEL_MIGRATIONS: Record<string, string> = {
    'gemini-2.5-flash': 'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite': 'gemini-3.5-flash-lite',
    'claude-3-5-sonnet-latest': 'claude-sonnet-4-5',
    'claude-3-5-haiku-latest': 'claude-haiku-4-5',
    'Smart Instant Mode': 'Live Map Search',
  };

  const LEGACY_UNCONFIGURED_DEFAULTS: Partial<Record<AiProviderKey, Record<string, string>>> = {
    openrouter: { 'google/gemini-2.5-flash': 'openrouter/free' },
  };

  const providerModels: Record<AiProviderKey, string> = {
    ...DEFAULT_SETTINGS.providerModels,
  };
  if (stored.providerModels && typeof stored.providerModels === 'object') {
    for (const provider of VALID_PROVIDERS) {
      const value = stored.providerModels[provider];
      if (typeof value === 'string' && value.trim().length > 0) {
        const cleaned = value.trim();
        let nextModel = RETIRED_MODEL_MIGRATIONS[cleaned] || cleaned;
        if (!providerKeys[provider]) {
          nextModel = LEGACY_UNCONFIGURED_DEFAULTS[provider]?.[nextModel] || nextModel;
        }
        providerModels[provider] = nextModel;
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

function readEnvFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (!env) return null;
    const apiKey = (env.VITE_FIREBASE_API_KEY || '').trim();
    const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
    const appId = (env.VITE_FIREBASE_APP_ID || '').trim();
    const authDomain = (
      env.VITE_FIREBASE_AUTH_DOMAIN ||
      (projectId ? `${projectId}.firebaseapp.com` : '')
    ).trim();
    if (!apiKey || !projectId || !appId) return null;
    return {
      apiKey,
      authDomain,
      projectId,
      appId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

export function loadFirebaseConfig(): FirebaseWebConfig | null {
  const stored = readJson<Partial<FirebaseWebConfig>>(STORAGE_KEYS.firebaseConfig);
  if (
    stored &&
    typeof stored.apiKey === 'string' &&
    stored.apiKey.trim().length > 4 &&
    typeof stored.projectId === 'string' &&
    stored.projectId.trim().length > 1 &&
    typeof stored.appId === 'string' &&
    stored.appId.trim().length > 4
  ) {
    const projectId = stored.projectId.trim();
    return {
      apiKey: stored.apiKey.trim(),
      projectId,
      appId: stored.appId.trim(),
      authDomain:
        typeof stored.authDomain === 'string' && stored.authDomain.trim().length > 0
          ? stored.authDomain.trim()
          : `${projectId}.firebaseapp.com`,
      storageBucket:
        typeof stored.storageBucket === 'string' && stored.storageBucket.trim()
          ? stored.storageBucket.trim()
          : undefined,
      messagingSenderId:
        typeof stored.messagingSenderId === 'string' && stored.messagingSenderId.trim()
          ? stored.messagingSenderId.trim()
          : undefined,
    };
  }
  return readEnvFirebaseConfig();
}

export function saveFirebaseConfig(config: FirebaseWebConfig | null): void {
  const local = getStorage('local');
  if (!local) return;
  if (!config || !config.apiKey.trim() || !config.projectId.trim() || !config.appId.trim()) {
    try {
      local.removeItem(STORAGE_KEYS.firebaseConfig);
    } catch {
      // Ignore
    }
    return;
  }
  const projectId = config.projectId.trim();
  writeJson(STORAGE_KEYS.firebaseConfig, {
    apiKey: config.apiKey.trim(),
    projectId,
    appId: config.appId.trim(),
    authDomain: config.authDomain.trim() || `${projectId}.firebaseapp.com`,
    storageBucket: config.storageBucket?.trim() || undefined,
    messagingSenderId: config.messagingSenderId?.trim() || undefined,
  });
}

export function clearFirebaseConfig(): void {
  saveFirebaseConfig(null);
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
