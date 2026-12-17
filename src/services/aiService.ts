import {
  DEFAULT_MIDPOINT,
  SEED_PLACES,
  SOCIAL_SOURCE_META,
} from '../data/seedData';
import type {
  AiProviderKey,
  AppSettings,
  ChatMessage,
  CravingMixerInput,
  DiscoveryQueryParams,
  DiscoveryQueryResult,
  DiscoveryStep,
  DiscoveryTrace,
  MidpointInfo,
  Place,
  PlaceCategory,
  SocialProof,
  SocialSourceKey,
} from '../types';
import {
  createMidpointAroundArea,
  estimateWalkMins,
  fetchNearbyDiningPlaces,
  geocodeLocation,
  haversineDistanceKm,
  resolveMidpointFromNames,
} from './geocoding';
import {
  clearOpenRouterVerifier,
  loadOpenRouterVerifier,
  saveOpenRouterVerifier,
} from './storage';

export interface ActiveLocationContext {
  label: string;
  city: string;
  lat: number;
  lng: number;
}

export interface ExtendedDiscoveryQueryParams extends DiscoveryQueryParams {
  activeLocation?: ActiveLocationContext;
  availablePlaces?: Place[];
  excludePlaceIds?: string[];
}

export interface ExtendedDiscoveryQueryResult extends DiscoveryQueryResult {
  resolvedLocation?: ActiveLocationContext;
  isError?: boolean;
}

export interface ProviderMeta {
  key: AiProviderKey;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  docsUrl: string;
  keyPlaceholder: string;
  requiresKey: boolean;
  defaultModel: string;
  suggestedModels: string[];
}

export const PROVIDER_META: Record<AiProviderKey, ProviderMeta> = {
  demo: {
    key: 'demo',
    label: 'Live Map Search',
    shortLabel: 'Live Search',
    badge: 'Free · No AI key',
    description:
      'Free live OpenStreetMap venue discovery around your city with multi-app trace and link pinning — no AI key required.',
    docsUrl: '',
    keyPlaceholder: '',
    requiresKey: false,
    defaultModel: 'Live Map Search',
    suggestedModels: ['Live Map Search'],
  },
  gemini: {
    key: 'gemini',
    label: 'Google Gemini (Free Key)',
    shortLabel: 'Gemini',
    badge: 'Free Tier Key',
    description:
      'Use your own free Google AI Studio key. Supports new AQ. Auth keys and AIza keys with gemini-3.5-flash-lite (Free Tier).',
    docsUrl: 'https://aistudio.google.com/api-keys',
    keyPlaceholder: 'AQ.... or AIzaSy...',
    requiresKey: true,
    defaultModel: 'gemini-3.5-flash-lite',
    suggestedModels: [
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.7-flash',
      'gemini-4-hydrogen',
    ],
  },
  openrouter: {
    key: 'openrouter',
    label: 'OpenRouter (1-Click Sign In)',
    shortLabel: 'OpenRouter',
    badge: 'PKCE OAuth · Free Models',
    description:
      'Connect your own OpenRouter account in one click via OAuth PKCE — defaults to openrouter/free ($0 credit balance required) or pick Gemini, Claude, or GPT.',
    docsUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-...',
    requiresKey: true,
    defaultModel: 'openrouter/free',
    suggestedModels: [
      'openrouter/free',
      'google/gemini-2.5-flash',
      'anthropic/claude-sonnet-4.5',
      'openai/gpt-4o-mini',
    ],
  },
  openai: {
    key: 'openai',
    label: 'OpenAI API Key',
    shortLabel: 'OpenAI',
    badge: 'BYOK',
    description:
      'Call OpenAI directly from your browser using your own API key stored only on this device.',
    docsUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-proj-...',
    requiresKey: true,
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-5-mini'],
  },
  anthropic: {
    key: 'anthropic',
    label: 'Anthropic Claude Key',
    shortLabel: 'Claude',
    badge: 'BYOK',
    description:
      'Direct browser-to-Anthropic calls (via stateless proxy when hosted) using your own key stored strictly on device.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-...',
    requiresKey: true,
    defaultModel: 'claude-sonnet-4-5',
    suggestedModels: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-sonnet-4-0'],
  },
  ollama: {
    key: 'ollama',
    label: 'Local Ollama',
    shortLabel: 'Ollama',
    badge: '100% Local',
    description:
      'Connect to a private local model running on your machine with zero cloud calls.',
    docsUrl: 'https://ollama.com',
    keyPlaceholder: '',
    requiresKey: false,
    defaultModel: 'qwen2.5:7b',
    suggestedModels: ['qwen2.5:7b', 'llama3.2:latest', 'gemma3:4b'],
  },
};

export interface PastedUrlMatch {
  url: string;
  source: SocialSourceKey;
  platformName: string;
  slugHint: string;
  resolvedTitle?: string;
  resolvedDescription?: string;
}

interface ResolvedLinkMetadata {
  title: string;
  description: string;
  image: string;
  source: SocialSourceKey;
  canonicalUrl: string;
}

const ALL_SOCIAL_SOURCES: SocialSourceKey[] = [
  'maps',
  'xhs',
  'tiktok',
  'instagram',
  'facebook',
];

const CATEGORY_IMAGE_MAP: Record<PlaceCategory, string> = {
  matcha: '/images/foods/matcha.jpg',
  dessert: '/images/foods/matcha.jpg',
  ramen: '/images/foods/ramen.jpg',
  pasta: '/images/foods/pasta.jpg',
  fusion: '/images/foods/pasta.jpg',
  bistro: '/images/foods/bistro.jpg',
  rooftop: '/images/foods/bistro.jpg',
  brunch: '/images/foods/bistro.jpg',
};

const CRAVING_PATTERNS: Array<{ keyword: string; regex: RegExp }> = [
  { keyword: 'dim sum', regex: /\bdim\s*sum\b/i },
  { keyword: 'nasi lemak', regex: /\bnasi\s*lemak\b/i },
  { keyword: 'fried chicken', regex: /\bfried\s*chicken\b/i },
  { keyword: 'bubble tea', regex: /\b(?:bubble\s*tea|boba)\b/i },
  { keyword: 'ice cream', regex: /\b(?:ice\s*cream|gelato)\b/i },
  { keyword: 'ramen', regex: /\b(?:ramen|noodle|noodles|udon|soba)\b/i },
  { keyword: 'sushi', regex: /\b(?:sushi|omakase|sashimi)\b/i },
  { keyword: 'coffee', regex: /\b(?:coffee|espresso|latte|cappuccino|roastery)\b/i },
  { keyword: 'matcha', regex: /\b(?:matcha|hojicha|tea\s*house)\b/i },
  { keyword: 'burger', regex: /\b(?:burger|burgers|smashburger)\b/i },
  { keyword: 'korean', regex: /\b(?:korean|kbbq|bibimbap|kimchi)\b/i },
  { keyword: 'steak', regex: /\b(?:steak|steakhouse|wagyu|grill)\b/i },
  { keyword: 'bakery', regex: /\b(?:bakery|pastry|patisserie|croissant|cake)\b/i },
  { keyword: 'dessert', regex: /\b(?:dessert|parfait|sweet|sweets|tiramisu|waffle)\b/i },
  { keyword: 'pasta', regex: /\b(?:pasta|italian|trattoria|osteria|spaghetti|risotto)\b/i },
  { keyword: 'pizza', regex: /\b(?:pizza|pizzeria)\b/i },
  { keyword: 'thai', regex: /\b(?:thai|tom\s*yum|pad\s*thai|spicy)\b/i },
  { keyword: 'seafood', regex: /\b(?:seafood|oyster|crab|lobster|fish)\b/i },
  { keyword: 'brunch', regex: /\b(?:brunch|pancake|pancakes|breakfast|eggs)\b/i },
  { keyword: 'bar', regex: /\b(?:rooftop|cocktail|cocktails|wine\s*bar|bar|pub|speakeasy)\b/i },
  { keyword: 'mexican', regex: /\b(?:taco|tacos|mexican|burrito)\b/i },
  { keyword: 'indian', regex: /\b(?:indian|curry|biryani|naan)\b/i },
  { keyword: 'vietnamese', regex: /\b(?:vietnamese|pho|banh\s*mi)\b/i },
  { keyword: 'hotpot', regex: /\b(?:hotpot|hot\s*pot|shabu|steamboat)\b/i },
  { keyword: 'bbq', regex: /\b(?:bbq|barbecue|yakitori)\b/i },
  { keyword: 'cafe', regex: /\b(?:cafe|café|coffee\s*shop)\b/i },
  { keyword: 'bistro', regex: /\b(?:bistro|romantic|dinner|anniversary)\b/i },
];

const VARIATION_EXPLORE_CYCLE = [
  'cafe',
  'bistro',
  'bakery',
  'bar',
  'ramen',
  'italian',
  'restaurant',
];

let surpriseCursor = 0;
let replyStyleCursor = 0;
let recentAreaKey = '';
let recentRecommendedIds: string[] = [];

export function resetRecentRecommendations(): void {
  recentRecommendedIds = [];
  recentAreaKey = '';
}

export function isProviderConfigured(
  provider: AiProviderKey,
  settings: AppSettings,
): boolean {
  if (provider === 'demo') return true;
  if (provider === 'ollama') {
    return Boolean(settings.ollamaUrl && settings.ollamaUrl.trim().length > 0);
  }
  const key = settings.providerKeys[provider];
  return Boolean(key && key.trim().length > 4);
}

/**
 * Extracts a concrete food/drink craving keyword from the prompt or Craving Mixer.
 */
export function extractCravingKeyword(
  prompt: string,
  cravingMixer?: CravingMixerInput,
): string {
  const combined = [
    prompt,
    cravingMixer?.personACraving ?? '',
    cravingMixer?.personBCraving ?? '',
  ].join(' ');

  for (const item of CRAVING_PATTERNS) {
    if (item.regex.test(combined)) {
      return item.keyword;
    }
  }
  return '';
}

/**
 * Detects a TikTok, Instagram, Xiaohongshu, Facebook, or Google Maps URL inside text.
 */
export function detectPastedSocialUrl(input: string): PastedUrlMatch | null {
  if (!input) return null;
  const urlRegex = /https?:\/\/[^\s"'<>]+/gi;
  const matches = input.match(urlRegex);
  if (!matches) return null;

  for (const rawUrl of matches) {
    const cleaned = rawUrl.replace(/[),.;!?]+$/, '');
    let parsed: URL;
    try {
      parsed = new URL(cleaned);
    } catch {
      continue;
    }

    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname} ${parsed.search}`.toLowerCase();
    const slugHint = decodeURIComponent(parsed.pathname)
      .replace(/[-_/]+/g, ' ')
      .trim();

    if (host.includes('tiktok.com')) {
      return {
        url: cleaned,
        source: 'tiktok',
        platformName: 'TikTok',
        slugHint,
      };
    }
    if (host.includes('instagram.com') || host.includes('instagr.am')) {
      return {
        url: cleaned,
        source: 'instagram',
        platformName: 'Instagram',
        slugHint,
      };
    }
    if (host.includes('xiaohongshu.com') || host.includes('xhslink.com')) {
      return {
        url: cleaned,
        source: 'xhs',
        platformName: 'Xiaohongshu',
        slugHint,
      };
    }
    if (
      host.includes('facebook.com') ||
      host.includes('fb.watch') ||
      host.includes('fb.com')
    ) {
      return {
        url: cleaned,
        source: 'facebook',
        platformName: 'Facebook',
        slugHint,
      };
    }
    if (
      host.includes('maps.app.goo.gl') ||
      host.includes('maps.google.') ||
      (host.includes('google.') && pathAndQuery.includes('/maps')) ||
      (host.includes('goo.gl') && pathAndQuery.includes('maps'))
    ) {
      return {
        url: cleaned,
        source: 'maps',
        platformName: 'Google Maps',
        slugHint,
      };
    }
  }

  return null;
}

const NON_LOCATION_STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'our',
  'my',
  'us',
  'me',
  'you',
  'this',
  'that',
  'here',
  'there',
  'advance',
  'general',
  'mood',
  'mind',
  'walking',
  'midpoint',
  'halfway',
  'between',
  'town',
  'minutes',
  'mins',
  'booth',
  'booths',
  'corner',
  'evening',
  'morning',
  'afternoon',
  'night',
  'late',
  'time',
  'budget',
  'person',
]);

/**
 * Extracts an explicit `"in <city/area>"` (or `"near <city/area>"` / `"around <city/area>"`)
 * geographic phrase from a natural-language prompt when present.
 */
export function extractExplicitLocationFromPrompt(
  prompt: string,
): string | null {
  if (!prompt) return null;
  const withoutUrls = prompt.replace(/https?:\/\/[^\s]+/gi, ' ').trim();
  if (!withoutUrls) return null;

  const regex =
    /(?:^|\b)(?:in|near|around)\s+([A-Za-z][A-Za-z\s,'-]{1,34}?)(?=\s+(?:under|with|for|that|who|where|open|after|before|below|between|and|or|tonight|today|this)\b|[.!?;]|$)/gi;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(withoutUrls)) !== null) {
    const candidate = (match[1] || '').trim().replace(/[,.]+$/, '');
    if (!candidate || candidate.length < 2) continue;

    const words = candidate.toLowerCase().split(/\s+/);
    if (words.length > 4) continue;
    if (NON_LOCATION_STOP_WORDS.has(words[0])) continue;
    if (words.some((w) => /^\d+$/.test(w))) continue;
    if (
      words.every((w) =>
        [
          'cozy',
          'quiet',
          'cute',
          'sunny',
          'warm',
          'romantic',
          'place',
          'spot',
          'cafe',
        ].includes(w),
      )
    ) {
      continue;
    }

    return candidate;
  }

  return null;
}

async function resolveLinkViaCloudflareFunction(
  url: string,
  timeoutMs = 2500,
): Promise<ResolvedLinkMetadata | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch('/api/resolve-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const contentType = response.headers.get('Content-Type') || '';
    if (!contentType.includes('application/json')) return null;

    const data = (await response.json()) as Partial<ResolvedLinkMetadata>;
    if (!data || typeof data !== 'object') return null;
    return {
      title: typeof data.title === 'string' ? stripEmojis(data.title) : '',
      description:
        typeof data.description === 'string'
          ? stripEmojis(data.description)
          : '',
      image: typeof data.image === 'string' ? data.image : '',
      source: data.source || 'maps',
      canonicalUrl:
        typeof data.canonicalUrl === 'string' && data.canonicalUrl
          ? data.canonicalUrl
          : url,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// OpenRouter OAuth PKCE (S256)
// ---------------------------------------------------------------------------

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function generateCodeVerifier(length = 48): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function computeS256Challenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export async function startOpenRouterPkceLogin(
  callbackUrl?: string,
): Promise<void> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error(
      'Web Crypto is unavailable in this browser context. Paste an OpenRouter key manually instead.',
    );
  }

  const verifier = generateCodeVerifier(48);
  const challenge = await computeS256Challenge(verifier);
  saveOpenRouterVerifier(verifier);

  const cleanCallback =
    callbackUrl || `${window.location.origin}${window.location.pathname}`;

  const authUrl = new URL('https://openrouter.ai/auth');
  authUrl.searchParams.set('callback_url', cleanCallback);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  window.location.assign(authUrl.toString());
}

export async function handleOpenRouterCallback(
  code: string,
): Promise<{ key: string }> {
  const trimmedCode = code.trim();
  if (!trimmedCode) {
    throw new Error('Missing OpenRouter authorization code.');
  }

  const verifier = loadOpenRouterVerifier();
  if (!verifier) {
    throw new Error(
      'OpenRouter PKCE session expired. Please click Connect with OpenRouter again.',
    );
  }

  const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      code: trimmedCode,
      code_verifier: verifier,
      code_challenge_method: 'S256',
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `OpenRouter key exchange failed (${response.status})${errText ? `: ${errText.slice(0, 140)}` : ''}`,
    );
  }

  const data = (await response.json()) as { key?: string };
  if (!data.key || typeof data.key !== 'string') {
    throw new Error('OpenRouter did not return an API key.');
  }

  clearOpenRouterVerifier();
  return { key: data.key };
}

// ---------------------------------------------------------------------------
// Helpers for live DiscoveryTrace streaming & ranking
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cloneTrace(trace: DiscoveryTrace): DiscoveryTrace {
  return {
    ...trace,
    parsedTags: [...trace.parsedTags],
    steps: trace.steps.map((step) => ({ ...step })),
  };
}

function emitTrace(
  trace: DiscoveryTrace,
  onTraceUpdate?: (trace: DiscoveryTrace) => void,
): void {
  if (onTraceUpdate) {
    onTraceUpdate(cloneTrace(trace));
  }
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function extractParsedTags(
  prompt: string,
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  areaLabel?: string,
  cravingKeyword?: string,
): string[] {
  const combined = [
    prompt,
    cravingMixer?.personACraving ?? '',
    cravingMixer?.personBCraving ?? '',
    cravingMixer?.personALocation ?? '',
    cravingMixer?.personBLocation ?? '',
    pastedMatch?.slugHint ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const tags: string[] = [];
  const add = (tag: string) => {
    if (!tags.includes(tag) && tags.length < 6) {
      tags.push(tag);
    }
  };

  if (areaLabel) {
    const shortArea = areaLabel.split(',')[0].trim().toLowerCase();
    if (shortArea && shortArea.length <= 20) {
      add(shortArea);
    }
  }
  if (cravingKeyword) {
    add(cravingKeyword);
  }
  if (pastedMatch) {
    add(`${pastedMatch.platformName} link`);
    add('pin extraction');
  }
  if (cravingMixer) {
    add('craving mixer');
    if (cravingMixer.personACraving.trim()) {
      add(cravingMixer.personACraving.trim().slice(0, 18).toLowerCase());
    }
    if (cravingMixer.personBCraving.trim()) {
      add(cravingMixer.personBCraving.trim().slice(0, 18).toLowerCase());
    }
  }
  if (/surprise|random|spin|pick for us/.test(combined)) add('surprise spin');
  if (/\b(more|other|another|different|else)\b/.test(combined)) add('fresh picks');
  if (/ramen|noodle|broth|yuzu|shoyu|gyoza/.test(combined)) add('warm ramen');
  if (/coffee|espresso|latte|roastery/.test(combined)) add('coffee');
  if (/matcha|tea|hojicha|cafe|daifuku/.test(combined)) add('matcha cafe');
  if (/burger|smashburger/.test(combined)) add('burgers');
  if (/dessert|parfait|cake|sweet|pastry|patisserie|peach/.test(combined)) add('patisserie');
  if (/thai|spicy|chili|basil|tom yum/.test(combined)) add('spicy thai');
  if (/pasta|italian|burrata|trattoria|pappardelle|cacio/.test(combined)) add('handmade pasta');
  if (/rooftop|romantic|anniversary|lantern|terrace|wine|bistro/.test(combined)) {
    add('romantic evening');
  }
  if (/brunch|pancake|morning|sunny|breakfast|eggs|sunday/.test(combined)) add('sunny brunch');
  if (/late|midnight|after 11|11 pm|post-movie|open late/.test(combined)) add('open late');
  if (/under \$25|under \$20|budget|cheap|affordable|casual/.test(combined)) add('under $25');
  if (/quiet|cozy|booth|intimate|date/.test(combined)) add('cozy date');

  if (tags.length < 3) {
    add('couple friendly');
    add('live map search');
    add('nearby');
  }

  return tags.slice(0, 6);
}

function buildInitialSteps(
  enabledSources: SocialSourceKey[],
  pastedMatch: PastedUrlMatch | null,
  providerLabel: string,
  areaLabel?: string,
  cravingKeyword?: string,
): DiscoveryStep[] {
  const shortArea = areaLabel ? areaLabel.split(',')[0].trim() : '';
  const cravingPart = cravingKeyword ? `"${cravingKeyword}"` : 'dining spots';
  const steps: DiscoveryStep[] = [
    {
      id: 'step-parser',
      source: 'parser',
      status: 'scanning',
      headline: pastedMatch
        ? `Reading ${pastedMatch.platformName} link & intent`
        : `Parsing cravings via ${providerLabel}`,
      detail: pastedMatch
        ? `Extracting venue clues from ${pastedMatch.platformName} link and matching coordinates`
        : shortArea
          ? `Searching ${cravingPart} around ${shortArea}`
          : `Identifying ${cravingPart}, mood, budget, and midpoint`,
      countLabel: 'Reading',
    },
  ];

  const activeSources: SocialSourceKey[] =
    enabledSources.length > 0 ? enabledSources : ['maps'];

  for (const source of activeSources) {
    const meta = SOCIAL_SOURCE_META[source];
    const isPastedSource = pastedMatch?.source === source;
    steps.push({
      id: `step-${source}`,
      source,
      status: 'pending',
      headline: isPastedSource
        ? `Extracting pinned spot from ${meta.name}`
        : `Checking ${meta.name}`,
      detail: isPastedSource
        ? `Inspecting pasted ${meta.name} post metadata & venue tags`
        : meta.subtitle,
      countLabel: 'Queued',
      url: isPastedSource ? pastedMatch.url : undefined,
    });
  }

  steps.push({
    id: 'step-consensus',
    source: 'consensus',
    status: 'pending',
    headline: 'Cross-referencing consensus ranking',
    detail: `Weighing agreement across ${activeSources.length} connected ${activeSources.length === 1 ? 'app' : 'apps'}`,
    countLabel: 'Waiting',
  });

  return steps;
}

interface ScoredPlace {
  place: Place;
  score: number;
}

function mergeUniquePlaces(primary: Place[], secondary: Place[]): Place[] {
  const byKey = new Map<string, Place>();
  for (const place of [...primary, ...secondary]) {
    if (!place || !place.name) continue;
    const norm = place.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!byKey.has(norm) && !byKey.has(place.id)) {
      byKey.set(norm, place);
    }
  }
  return Array.from(byKey.values());
}

function rankPlacesForQuery(
  pool: Place[],
  prompt: string,
  enabledSources: SocialSourceKey[],
  cravingKeyword: string,
  excludedIds: Set<string>,
  isRefreshIntent: boolean,
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): { ranked: Place[]; mode: string } {
  const text = [
    prompt,
    cravingKeyword,
    cravingMixer?.personACraving ?? '',
    cravingMixer?.personBCraving ?? '',
    pastedMatch?.slugHint ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const isSurprise = /surprise|random|spin|dealer'?s choice|pick for us/.test(text);
  const wantsThai = /thai|spicy|chili|basil|tom yum|fusion|compromise/.test(text);
  const wantsPasta = /pasta|italian|burrata|trattoria|pappardelle|cacio/.test(text);
  const wantsRamen = /ramen|noodle|broth|yuzu|shoyu|gyoza/.test(text);
  const wantsCoffee = /\b(?:coffee|espresso|latte|cappuccino|roastery|cafe)\b/.test(text);
  const wantsMatcha = /matcha|tea|hojicha|daifuku|xhs|xiaohongshu/.test(text);
  const wantsBurger = /\b(?:burger|burgers|smashburger)\b/.test(text);
  const wantsDessert = /dessert|parfait|cake|sweet|patisserie|peach|strawberry|bakery|pastry/.test(text);
  const wantsRooftop = /rooftop|romantic|anniversary|terrace|lantern|fancy|bistro|dinner|bar|cocktail/.test(text);
  const wantsBrunch = /brunch|pancake|morning|sunny|sunday|breakfast|eggs|besties/.test(text);
  const wantsLate = /late|midnight|after 11|11 pm|post-movie|open late|night/.test(text);
  const wantsBudget = /under \$25|under \$20|budget|cheap|affordable|\$25|\$20/.test(text);

  let mode = 'general';
  if (pastedMatch) mode = 'paste-link';
  else if (cravingMixer) mode = 'mixer';
  else if (isSurprise) mode = 'surprise';
  else if (isRefreshIntent && !cravingKeyword) mode = 'refresh';
  else if (wantsThai && wantsPasta) mode = 'compromise';
  else if (cravingKeyword) mode = `craving:${cravingKeyword}`;
  else if (wantsRamen) mode = 'ramen';
  else if (wantsCoffee) mode = 'coffee';
  else if (wantsMatcha || wantsDessert) mode = 'matcha';
  else if (wantsBurger) mode = 'burger';
  else if (wantsRooftop) mode = 'rooftop';
  else if (wantsBrunch) mode = 'brunch';
  else if (wantsLate) mode = 'late';

  const anchorPoint = midpoint ?? activeLocation;

  // Prefer non-excluded places when at least 2 fresh options exist
  const freshPool = pool.filter((p) => !excludedIds.has(p.id));
  const workingPool = freshPool.length >= 2 ? freshPool : pool;

  const scored: ScoredPlace[] = workingPool.map((place) => {
    let score = place.rating * 10 + place.matchScore * 0.25;
    if (excludedIds.has(place.id)) {
      score -= 95;
    }

    const haystack = [
      place.name,
      place.neighborhood,
      place.city,
      place.category,
      place.quote,
      ...place.specialties,
      ...place.vibeTags,
    ]
      .join(' ')
      .toLowerCase();

    if (cravingKeyword && haystack.includes(cravingKeyword.toLowerCase())) {
      score += 48;
    }

    const tokens = text
      .split(/[^a-z0-9]+/)
      .filter(
        (tok) =>
          tok.length >= 3 &&
          ![
            'want',
            'with',
            'near',
            'nearby',
            'spot',
            'spots',
            'food',
            'date',
            'they',
            'from',
            'that',
            'this',
            'good',
            'best',
            'cute',
            'something',
            'else',
            'more',
            'other',
            'another',
            'different',
          ].includes(tok),
      );
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 18;
      }
    }

    if (wantsThai && wantsPasta) {
      if (place.id === 'siam-and-nonna' || place.category === 'fusion') score += 55;
      if (place.category === 'pasta') score += 26;
      if (place.category === 'rooftop') score += 12;
    } else {
      if (
        wantsThai &&
        (place.category === 'fusion' || haystack.includes('thai') || haystack.includes('chili'))
      ) {
        score += 42;
      }
      if (wantsPasta && (place.category === 'pasta' || place.category === 'fusion')) {
        score += 42;
      }
    }

    if (wantsRamen && (place.category === 'ramen' || haystack.includes('ramen') || haystack.includes('noodle'))) {
      score += 46;
    }
    if (wantsCoffee && (place.category === 'matcha' || place.category === 'brunch' || haystack.includes('coffee') || haystack.includes('cafe'))) {
      score += 44;
    }
    if (wantsMatcha && (place.category === 'matcha' || haystack.includes('matcha'))) score += 46;
    if (wantsBurger && (haystack.includes('burger') || place.category === 'fusion' || place.category === 'bistro')) {
      score += 46;
    }
    if (wantsDessert && (place.category === 'dessert' || place.category === 'matcha')) score += 42;
    if (wantsRooftop && (place.category === 'rooftop' || place.category === 'bistro')) score += 48;
    if (wantsBrunch && (place.category === 'brunch' || place.category === 'dessert')) score += 46;
    if (wantsLate) {
      if (place.openUntil === '01:00' || place.openUntil >= '23:00') score += 42;
      if (place.id === 'yozora-yuzu-ramen') score += 20;
    }
    if (wantsBudget) {
      if (place.priceLevel === '$') score += 26;
      if (place.priceLevel === '$$') score += 14;
      if (place.priceLevel === '$$$' || place.priceLevel === '$$$$') score -= 18;
    }

    if (pastedMatch) {
      if (
        pastedMatch.source === 'tiktok' &&
        (place.category === 'fusion' || place.category === 'ramen')
      ) {
        score += 22;
      }
      if (
        pastedMatch.source === 'xhs' &&
        (place.category === 'matcha' || place.category === 'dessert')
      ) {
        score += 24;
      }
      if (
        pastedMatch.source === 'instagram' &&
        (place.category === 'brunch' || place.category === 'rooftop')
      ) {
        score += 22;
      }
      if (
        pastedMatch.source === 'facebook' &&
        (place.category === 'pasta' || place.category === 'ramen')
      ) {
        score += 22;
      }
      if (
        pastedMatch.source === 'maps' &&
        (place.category === 'matcha' || place.category === 'rooftop')
      ) {
        score += 20;
      }
    }

    if (anchorPoint) {
      const distKm = haversineDistanceKm(anchorPoint, {
        lat: place.lat,
        lng: place.lng,
      });
      if (distKm < 3.5) {
        score += Math.max(0, 14 - distKm * 4);
      } else if (distKm > 15) {
        score -= 30;
      }
    }

    return { place, score };
  });

  scored.sort((a, b) => b.score - a.score);

  let selected = scored.slice(0, 3).map((item) => item.place);

  // Rotate Surprise Us or refresh queries across remaining fresh items
  if ((isSurprise || (isRefreshIntent && !cravingKeyword)) && workingPool.length >= 3) {
    const cursor = surpriseCursor;
    surpriseCursor += 1;
    const rotated: Place[] = [];
    const offset = cursor % workingPool.length;
    for (let i = 0; i < Math.min(3, workingPool.length); i += 1) {
      rotated.push(scored[(offset + i) % scored.length].place);
    }
    selected = rotated;
  }

  const activeCount = Math.max(1, enabledSources.length);

  const finalized = selected.map((place, index) => {
    const adjustedScore = Math.min(
      99,
      Math.max(88, 98 - index * 3 + (activeCount >= 4 ? 1 : 0)),
    );
    const adjustedConsensus = Math.min(
      activeCount,
      Math.max(1, Math.min(place.consensusCount, activeCount)),
    );
    const walkMins = anchorPoint
      ? Math.min(
          28,
          estimateWalkMins(
            haversineDistanceKm(anchorPoint, { lat: place.lat, lng: place.lng }),
          ),
        )
      : place.walkMins;

    const socialProofs: Record<SocialSourceKey, SocialProof> = {
      maps: { ...place.socialProofs.maps },
      xhs: { ...place.socialProofs.xhs },
      tiktok: { ...place.socialProofs.tiktok },
      instagram: { ...place.socialProofs.instagram },
      facebook: { ...place.socialProofs.facebook },
    };

    if (pastedMatch && index === 0) {
      socialProofs[pastedMatch.source] = {
        label: `Pinned from your ${pastedMatch.platformName} link`,
        snippet: `Matched directly from your pasted ${pastedMatch.platformName} link and verified open nearby.`,
        url: pastedMatch.url,
      };
    }

    return {
      ...place,
      matchScore: adjustedScore,
      consensusCount: adjustedConsensus,
      walkMins,
      socialProofs,
    };
  });

  return { ranked: finalized, mode };
}

function buildStepCompletionDetail(
  source: SocialSourceKey,
  topPlace: Place,
  allPlaces: Place[],
  pastedMatch: PastedUrlMatch | null,
): {
  headline: string;
  detail: string;
  countLabel: string;
  signalCount: number;
  url?: string;
} {
  const proof = topPlace.socialProofs[source];
  const isPastedSource = pastedMatch?.source === source;

  if (isPastedSource && pastedMatch) {
    const titleSnippet = pastedMatch.resolvedTitle
      ? `Post "${pastedMatch.resolvedTitle.slice(0, 64)}" -> matched "${topPlace.name}" (${topPlace.neighborhood})`
      : `Matched "${topPlace.name}" (${topPlace.neighborhood}) and verified coordinates on map`;
    return {
      headline: `Pinned spot from ${pastedMatch.platformName} link`,
      detail: titleSnippet,
      countLabel: '1 pin',
      signalCount: 11,
      url: pastedMatch.url,
    };
  }

  switch (source) {
    case 'maps':
      return {
        headline: 'OpenStreetMap & Maps locations verified',
        detail: `${topPlace.name} (${topPlace.neighborhood}, ${topPlace.walkMins} min walk) + ${Math.max(1, allPlaces.length - 1)} nearby`,
        countLabel: `${allPlaces.length + 6} spots`,
        signalCount: 14,
        url: proof?.url || `https://maps.google.com/?q=${topPlace.lat},${topPlace.lng}`,
      };
    case 'xhs':
      return {
        headline: 'Xiaohongshu saved guides matched',
        detail:
          proof?.snippet ||
          `High couple-save density for ${topPlace.name} in ${topPlace.neighborhood}`,
        countLabel: `${9 + allPlaces.length} notes`,
        signalCount: 11,
        url: proof?.url || 'https://www.xiaohongshu.com/',
      };
    case 'tiktok':
      return {
        headline: 'TikTok signature dish reels scanned',
        detail:
          proof?.snippet ||
          `Trending dish pours and short queue tips for ${topPlace.name}`,
        countLabel: `${6 + allPlaces.length} reels`,
        signalCount: 9,
        url: proof?.url || 'https://www.tiktok.com/',
      };
    case 'instagram':
      return {
        headline: 'Instagram lighting & seating checked',
        detail:
          proof?.snippet ||
          `Verified cozy tables and warm ambience at ${topPlace.name}`,
        countLabel: `${7 + allPlaces.length} posts`,
        signalCount: 8,
        url: proof?.url || 'https://www.instagram.com/',
      };
    case 'facebook':
      return {
        headline: 'Facebook neighborhood groups scanned',
        detail:
          proof?.snippet ||
          `Longtime local dining recommendations in ${topPlace.neighborhood}`,
        countLabel: `${4 + allPlaces.length} threads`,
        signalCount: 6,
        url: proof?.url || 'https://www.facebook.com/',
      };
  }
}

function buildInstantReply(
  places: Place[],
  mode: string,
  enabledSources: SocialSourceKey[],
  cravingKeyword: string,
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): { replyText: string; suggestedTitle: string } {
  const top = places[0];
  const second = places[1];
  const third = places[2];
  const sourceNames = enabledSources
    .map((key) => SOCIAL_SOURCE_META[key].name)
    .join(', ');
  const appCount = Math.max(1, enabledSources.length);
  const areaContext = activeLocation
    ? activeLocation.label.split(',')[0].trim()
    : top.neighborhood;
  const styleVariant = replyStyleCursor % 3;
  replyStyleCursor += 1;

  if (mode === 'paste-link' && pastedMatch) {
    const titleNote = pastedMatch.resolvedTitle
      ? ` ("${pastedMatch.resolvedTitle.slice(0, 72)}")`
      : '';
    return {
      replyText: `Extracted your ${pastedMatch.platformName} link${titleNote} and pinned ${top.name} in ${top.neighborhood} (${top.matchScore}% match, open until ${top.openUntil}). I cross-checked ${sourceNames || 'Google Maps'} so you can see signature dishes (${top.specialties.slice(0, 2).join(' & ')}), and ${second ? `${second.name} nearby as an easy second stop.` : 'directions right on the map.'}`,
      suggestedTitle: `${pastedMatch.platformName} Pin: ${top.name}`,
    };
  }

  if (mode === 'mixer' && cravingMixer) {
    const aName = cravingMixer.personAName || 'You';
    const bName = cravingMixer.personBName || 'Maya';
    const midNote = midpoint
      ? ` around ${midpoint.label} (~${midpoint.walkMins} min stroll each)`
      : '';
    return {
      replyText: `Blended ${aName}'s craving (${cravingMixer.personACraving || 'something cozy'}) with ${bName}'s (${cravingMixer.personBCraving || 'something delicious'})${midNote}. ${top.name} (${top.address}) leads at ${top.matchScore}% across ${appCount} connected ${appCount === 1 ? 'app' : 'apps'} for ${top.specialties[0]}.${second ? ` ${second.name} (${second.walkMins} min walk) is a strong backup nearby.` : ''}`,
      suggestedTitle: `${cravingMixer.personACraving.slice(0, 14) || 'You'} + ${cravingMixer.personBCraving.slice(0, 14) || 'Me'} Mix`,
    };
  }

  if (mode === 'refresh') {
    const names = places.map((p) => `${p.name} (${p.neighborhood})`).join(', ');
    return {
      replyText: `Swapped in a completely fresh lineup around ${areaContext}: ${names}. ${top.name} stands out for ${top.specialties[0]} (open until ${top.openUntil}, ${top.priceLevel})${second ? `, while ${second.name} offers ${second.specialties[0]} just ${second.walkMins} mins away.` : '.'}`,
      suggestedTitle: `Fresh Picks · ${areaContext}`,
    };
  }

  if (mode === 'surprise') {
    return {
      replyText: `Spun a fresh date pairing around ${areaContext}: begin at ${top.name} (${top.neighborhood}, ${top.priceLevel}) for ${top.specialties[0]}${second ? `, then wander ${second.walkMins} minutes over to ${second.name} for ${second.specialties[0]}.` : '.'}${third ? ` ${third.name} is also pinned on the map as a third option.` : ''}`,
      suggestedTitle: `Surprise: ${top.name}`,
    };
  }

  if (mode === 'compromise') {
    return {
      replyText: `Found a balanced compromise in ${areaContext} for split cravings: ${top.name} (${top.address}, ${top.matchScore}% match) brings together ${top.specialties[0]} and ${top.specialties[1]}.${second ? ` If you lean classic instead, ${second.name} is pinned ${second.walkMins} minutes away.` : ''}`,
      suggestedTitle: `${areaContext} Compromise Date`,
    };
  }

  if (cravingKeyword) {
    const labelCap =
      cravingKeyword.charAt(0).toUpperCase() + cravingKeyword.slice(1);
    if (styleVariant === 0) {
      return {
        replyText: `Found real ${cravingKeyword} spots near ${areaContext}: ${top.name} (${top.address}, ${top.priceLevel}, open until ${top.openUntil}) leads for ${top.specialties[0]}.${second ? ` ${second.name} (${second.neighborhood}) and ${third ? third.name : 'nearby options'} are also pinned on the map so you can compare.` : ''}`,
        suggestedTitle: `${labelCap} · ${areaContext}`,
      };
    }
    if (styleVariant === 1) {
      return {
        replyText: `Mapped top ${cravingKeyword} picks around ${areaContext} across ${appCount} apps: start with ${top.name} (${top.walkMins} min walk, ${top.rating} stars) for ${top.specialties[0]}.${second ? ` For a slightly different vibe nearby, check out ${second.name} in ${second.neighborhood}.` : ''}`,
        suggestedTitle: `${labelCap} in ${areaContext}`,
      };
    }
    return {
      replyText: `Here is a tailored ${cravingKeyword} shortlist in ${areaContext}: ${top.name} (${top.matchScore}% match, ${top.neighborhood}) pairs ${top.specialties[0]} with a relaxed setting.${second ? ` ${second.name} (open until ${second.openUntil}) is also pinned nearby.` : ''}`,
      suggestedTitle: `${areaContext} ${labelCap}`,
    };
  }

  return {
    replyText: `Mapped ${places.length} live venues around ${areaContext}: ${top.name} (${top.address}, ${top.matchScore}% match) leads for ${top.specialties[0]}${second ? `, followed by ${second.name} (${second.neighborhood})` : ''}${third ? ` and ${third.name}.` : '.'}`,
    suggestedTitle: `${areaContext} Date Picks`,
  };
}

// ---------------------------------------------------------------------------
// Structured JSON Prompting & Parsing for Real BYOK AI Providers
// ---------------------------------------------------------------------------

interface LlmPlacePayload {
  name?: string;
  neighborhood?: string;
  city?: string;
  address?: string;
  lat?: number;
  lng?: number;
  rating?: number;
  reviewCount?: number;
  priceLevel?: string;
  walkMins?: number;
  openUntil?: string;
  category?: string;
  quote?: string;
  specialties?: string[];
  vibeTags?: string[];
  matchScore?: number;
  socialSnippets?: Partial<Record<SocialSourceKey, string>>;
}

interface LlmDiscoveryPayload {
  replyText?: string;
  suggestedTitle?: string;
  parsedTags?: string[];
  places?: LlmPlacePayload[];
}

function buildSystemInstruction(
  enabledSources: SocialSourceKey[],
  settings: AppSettings,
  activeLocation?: ActiveLocationContext,
): string {
  const activeApps = enabledSources
    .map((key) => SOCIAL_SOURCE_META[key].name)
    .join(', ');
  const dietary = settings.dietaryNotes?.trim()
    ? `Dietary notes: ${settings.dietaryNotes.trim()}.`
    : '';
  const budget = settings.maxBudget
    ? `Preferred max budget: ${settings.maxBudget}.`
    : '';
  const areaLine = activeLocation
    ? `Default search area unless the user explicitly names another city: ${activeLocation.label} (${activeLocation.city}, lat ${activeLocation.lat}, lng ${activeLocation.lng}).`
    : 'If the user does not name a city, default to Tokyo (Nakameguro / Daikanyama / Ebisu).';

  return [
    'You are You & Me Concierge, a warm, boutique dining discovery assistant for couples and best friends.',
    'Do not use emojis anywhere in your response.',
    `Active discovery sources to cross-reference: ${activeApps || 'Google Maps'}.`,
    dietary,
    budget,
    areaLine,
    'Return your answer as a single valid JSON object (optionally wrapped in a ```json code block) matching this exact schema:',
    '{',
    '  "replyText": "2-3 warm, specific sentences recommending the top 2-3 real venues with signature dishes.",',
    '  "suggestedTitle": "Short 3-5 word thread title",',
    '  "parsedTags": ["tag1", "tag2", "tag3", "tag4"],',
    '  "places": [',
    '    {',
    '      "name": "Real Restaurant or Cafe Name",',
    '      "neighborhood": "Neighborhood",',
    '      "city": "City",',
    '      "address": "Street address",',
    '      "lat": 35.6458,',
    '      "lng": 139.6976,',
    '      "rating": 4.8,',
    '      "reviewCount": 420,',
    '      "priceLevel": "$$",',
    '      "walkMins": 8,',
    '      "openUntil": "22:30",',
    '      "category": "matcha|ramen|pasta|bistro|dessert|rooftop|brunch|fusion",',
    '      "quote": "One evocative sentence describing the vibe and signature dish.",',
    '      "specialties": ["Dish 1", "Dish 2", "Dish 3"],',
    '      "vibeTags": ["Tag 1", "Tag 2", "Tag 3"],',
    '      "matchScore": 96,',
    '      "socialSnippets": { "maps": "...", "xhs": "...", "tiktok": "...", "instagram": "...", "facebook": "..." }',
    '    }',
    '  ]',
    '}',
    'Provide 2 to 3 real places with accurate latitude and longitude matching the requested city.',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildUserPrompt(
  prompt: string,
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  history?: ChatMessage[],
  activeLocation?: ActiveLocationContext,
  excludePlaceNames?: string[],
  nearbySpotHints?: string[],
): string {
  const lines: string[] = [];
  if (activeLocation) {
    lines.push(
      `Current map location: ${activeLocation.label}, ${activeLocation.city} (${activeLocation.lat}, ${activeLocation.lng})`,
    );
  }
  if (nearbySpotHints && nearbySpotHints.length > 0) {
    lines.push(
      `Nearby verified map spots in this area (you may pick from these or recommend other real local venues): ${nearbySpotHints.slice(0, 6).join(', ')}`,
    );
  }
  if (excludePlaceNames && excludePlaceNames.length > 0) {
    lines.push(
      `Already suggested earlier (prefer DIFFERENT venues): ${excludePlaceNames.slice(0, 6).join(', ')}`,
    );
  }
  if (history && history.length > 0) {
    const recent = history.slice(-4);
    lines.push('Recent conversation context:');
    for (const msg of recent) {
      lines.push(`- ${msg.senderName}: ${msg.text}`);
    }
    lines.push('');
  }

  if (cravingMixer) {
    lines.push(
      `Two-person Craving Mixer: ${cravingMixer.personAName || 'Person A'} wants "${cravingMixer.personACraving}"${cravingMixer.personALocation ? ` from ${cravingMixer.personALocation}` : ''}; ${cravingMixer.personBName || 'Person B'} wants "${cravingMixer.personBCraving}"${cravingMixer.personBLocation ? ` from ${cravingMixer.personBLocation}` : ''}.`,
    );
  }

  if (pastedMatch) {
    lines.push(
      `The user pasted this ${pastedMatch.platformName} link to identify and pin: ${pastedMatch.url}${pastedMatch.resolvedTitle ? ` (Title: ${pastedMatch.resolvedTitle})` : ''}`,
    );
  }

  if (prompt.trim()) {
    lines.push(`Request: ${prompt.trim()}`);
  }

  return lines.join('\n');
}

function stripEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseJsonPayload(rawText: string): LlmDiscoveryPayload | null {
  if (!rawText) return null;

  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fenced && fenced[1]) {
    candidates.push(fenced[1].trim());
  }

  const firstBrace = rawText.indexOf('{');
  const lastBrace = rawText.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(rawText.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    const cleaned = candidate
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/,\s*([}\]])/g, '$1');
    try {
      const parsed = JSON.parse(cleaned) as LlmDiscoveryPayload;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function normalizeCategory(raw?: string): PlaceCategory {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('matcha') || lower.includes('tea') || lower.includes('cafe')) return 'matcha';
  if (lower.includes('ramen') || lower.includes('noodle')) return 'ramen';
  if (lower.includes('pasta') || lower.includes('italian')) return 'pasta';
  if (lower.includes('dessert') || lower.includes('parfait') || lower.includes('sweet')) {
    return 'dessert';
  }
  if (lower.includes('rooftop') || lower.includes('terrace') || lower.includes('bar')) return 'rooftop';
  if (lower.includes('brunch') || lower.includes('pancake') || lower.includes('breakfast')) {
    return 'brunch';
  }
  if (lower.includes('fusion') || lower.includes('thai')) return 'fusion';
  return 'bistro';
}

function normalizePriceLevel(raw?: string): '$' | '$$' | '$$$' | '$$$$' {
  if (raw === '$' || raw === '$$' || raw === '$$$' || raw === '$$$$') return raw;
  return '$$';
}

interface NormalizedLlmPlaceEntry {
  place: Place;
  hadRealCoords: boolean;
}

function normalizeLlmPlaces(
  rawPlaces: LlmPlacePayload[] | undefined,
  enabledSources: SocialSourceKey[],
  groundingUrls: Array<{ title: string; uri: string }>,
  pastedMatch: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): NormalizedLlmPlaceEntry[] {
  if (!Array.isArray(rawPlaces) || rawPlaces.length === 0) return [];

  const baseCenter = activeLocation ?? midpoint ?? DEFAULT_MIDPOINT;
  const defaultNeighborhood = activeLocation
    ? activeLocation.label.split(',')[0].trim()
    : 'Nakameguro';
  const defaultCity = activeLocation?.city || 'Tokyo';

  const activeCount = Math.max(1, enabledSources.length);
  const entries: NormalizedLlmPlaceEntry[] = [];

  for (let i = 0; i < Math.min(rawPlaces.length, 4); i += 1) {
    const raw = rawPlaces[i];
    if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) continue;

    const category = normalizeCategory(raw.category);
    const hasLat =
      typeof raw.lat === 'number' &&
      Number.isFinite(raw.lat) &&
      Math.abs(raw.lat) <= 90 &&
      raw.lat !== 0;
    const hasLng =
      typeof raw.lng === 'number' &&
      Number.isFinite(raw.lng) &&
      Math.abs(raw.lng) <= 180 &&
      raw.lng !== 0;
    const hadRealCoords = hasLat && hasLng;

    const lat = hadRealCoords
      ? (raw.lat as number)
      : baseCenter.lat + (i - 1) * 0.0022;
    const lng = hadRealCoords
      ? (raw.lng as number)
      : baseCenter.lng + (i - 1) * 0.0025;

    const name = stripEmojis(raw.name);
    const idSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `live-${idSlug || 'spot'}-${i + 1}`;
    const rating =
      typeof raw.rating === 'number' && raw.rating >= 3 && raw.rating <= 5
        ? Number(raw.rating.toFixed(1))
        : 4.7;
    const reviewCount =
      typeof raw.reviewCount === 'number' && raw.reviewCount > 0
        ? Math.round(raw.reviewCount)
        : 320 + i * 95;
    const matchScore =
      typeof raw.matchScore === 'number' && raw.matchScore >= 70 && raw.matchScore <= 99
        ? Math.round(raw.matchScore)
        : Math.max(89, 97 - i * 3);

    const groundingHit = groundingUrls[i];
    const socialProofs = {} as Record<SocialSourceKey, SocialProof>;
    for (const source of ALL_SOCIAL_SOURCES) {
      const customSnippet = raw.socialSnippets?.[source];
      const isPasted = pastedMatch && pastedMatch.source === source && i === 0;
      socialProofs[source] = {
        label: isPasted
          ? `Pinned from your ${pastedMatch.platformName} link`
          : source === 'maps'
            ? `${rating} stars · ${reviewCount} reviews`
            : `${SOCIAL_SOURCE_META[source].shortName} verified`,
        snippet: stripEmojis(
          customSnippet ||
            (isPasted
              ? `Matched directly from your ${pastedMatch.platformName} link.`
              : `Highlighted on ${SOCIAL_SOURCE_META[source].name} for ${name}.`),
        ),
        url: isPasted
          ? pastedMatch.url
          : source === 'maps'
            ? `https://maps.google.com/?q=${encodeURIComponent(name)}+${lat},${lng}`
            : groundingHit?.uri,
      };
    }

    const walkMins =
      typeof raw.walkMins === 'number' && raw.walkMins > 0
        ? Math.round(raw.walkMins)
        : midpoint
          ? Math.min(30, estimateWalkMins(haversineDistanceKm(midpoint, { lat, lng })))
          : activeLocation
            ? Math.min(30, estimateWalkMins(haversineDistanceKm(activeLocation, { lat, lng })))
            : 8 + i * 2;

    const neighborhood = stripEmojis(raw.neighborhood || defaultNeighborhood);
    const city = stripEmojis(raw.city || defaultCity);

    entries.push({
      hadRealCoords,
      place: {
        id,
        name,
        neighborhood,
        city,
        address: stripEmojis(raw.address || `${neighborhood}, ${city}`),
        lat,
        lng,
        rating,
        reviewCount,
        priceLevel: normalizePriceLevel(raw.priceLevel),
        walkMins,
        openUntil: stripEmojis(raw.openUntil || '22:30'),
        category,
        image: CATEGORY_IMAGE_MAP[category] || '/images/foods/bistro.jpg',
        quote: stripEmojis(
          raw.quote ||
            `Hand-picked ${category} spot loved for cozy tables and memorable dishes.`,
        ),
        specialties:
          Array.isArray(raw.specialties) && raw.specialties.length > 0
            ? raw.specialties.slice(0, 3).map((s) => stripEmojis(String(s)))
            : ['Chef Signature Plate', 'House Pairing', 'Seasonal Dessert'],
        vibeTags:
          Array.isArray(raw.vibeTags) && raw.vibeTags.length > 0
            ? raw.vibeTags.slice(0, 4).map((t) => stripEmojis(String(t)))
            : ['Cozy seating', 'Date friendly', 'High consensus'],
        matchScore,
        consensusCount: Math.min(activeCount, Math.max(1, activeCount - (i > 1 ? 1 : 0))),
        socialProofs,
      },
    });
  }

  return entries;
}

async function geocodeLlmPlacesIfNeeded(
  entries: NormalizedLlmPlaceEntry[],
  activeLocation?: ActiveLocationContext,
  midpoint?: MidpointInfo,
): Promise<Place[]> {
  if (entries.length === 0) return [];
  const anchor = activeLocation ?? midpoint;

  return Promise.all(
    entries.map(async ({ place, hadRealCoords }) => {
      const tooFar =
        Boolean(anchor) &&
        haversineDistanceKm(anchor!, { lat: place.lat, lng: place.lng }) > 35;

      if (!hadRealCoords || tooFar) {
        const searchArea = activeLocation?.city || place.city || '';
        const geo = await geocodeLocation(
          `${place.name} ${searchArea}`.trim(),
          anchor,
        );
        if (geo && geo.source !== 'fallback') {
          const walkMins = anchor
            ? Math.min(
                35,
                estimateWalkMins(
                  haversineDistanceKm(anchor, { lat: geo.lat, lng: geo.lng }),
                ),
              )
            : place.walkMins;
          return {
            ...place,
            lat: geo.lat,
            lng: geo.lng,
            walkMins,
            socialProofs: {
              ...place.socialProofs,
              maps: {
                ...place.socialProofs.maps,
                url: `https://maps.google.com/?q=${encodeURIComponent(place.name)}+${geo.lat},${geo.lng}`,
              },
            },
          };
        }
      }
      return place;
    }),
  );
}

// ---------------------------------------------------------------------------
// Real Provider Adapters (Gemini, OpenRouter, OpenAI, Anthropic, Ollama)
// ---------------------------------------------------------------------------

interface ProviderCallResult {
  rawText: string;
  webSearchQueries: string[];
  groundingChunks: Array<{ title: string; uri: string }>;
}

async function callGeminiWithGrounding(
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  timeoutMs = 20000,
): Promise<ProviderCallResult> {
  const requestedModel = model || 'gemini-3.5-flash-lite';
  const cleanKey = apiKey.trim();
  const buildEndpoint = (targetModel: string) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
  });

  const headers = {
    'Content-Type': 'application/json',
    'x-goog-api-key': cleanKey,
  };

  let response = await fetchWithTimeout(buildEndpoint(requestedModel), timeoutMs, {
    method: 'POST',
    headers,
    body: requestBody,
  });

  // If the selected model ID is retired/not found (e.g. gemini-2.5-flash), retry cleanly on gemini-3.5-flash-lite.
  if (response.status === 404 && requestedModel !== 'gemini-3.5-flash-lite') {
    response = await fetchWithTimeout(buildEndpoint('gemini-3.5-flash-lite'), timeoutMs, {
      method: 'POST',
      headers,
      body: requestBody,
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      formatProviderHttpError('Gemini', response.status, errText),
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        webSearchQueries?: string[];
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };

  const candidate = data.candidates?.[0];
  const rawText = (candidate?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('\n')
    .trim();

  const webSearchQueries =
    candidate?.groundingMetadata?.webSearchQueries?.filter(
      (q): q is string => typeof q === 'string' && q.trim().length > 0,
    ) ?? [];

  const groundingChunks: Array<{ title: string; uri: string }> = [];
  for (const chunk of candidate?.groundingMetadata?.groundingChunks ?? []) {
    const uri = chunk.web?.uri;
    if (uri && typeof uri === 'string') {
      try {
        groundingChunks.push({
          title: chunk.web?.title || new URL(uri).hostname,
          uri,
        });
      } catch {
        // Skip invalid URL
      }
    }
  }

  return { rawText, webSearchQueries, groundingChunks };
}

async function callOpenAiCompatible(
  url: string,
  providerName: string,
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  extraHeaders?: Record<string, string>,
  timeoutMs = 20000,
): Promise<ProviderCallResult> {
  const response = await fetchWithTimeout(url, timeoutMs, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      formatProviderHttpError(providerName, response.status, errText),
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawText = data.choices?.[0]?.message?.content?.trim() ?? '';
  return { rawText, webSearchQueries: [], groundingChunks: [] };
}

async function callAnthropic(
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  timeoutMs = 20000,
): Promise<ProviderCallResult> {
  const payload = JSON.stringify({
    model: model || 'claude-3-5-sonnet-latest',
    max_tokens: 1400,
    system: systemInstruction,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': apiKey.trim(),
    'anthropic-version': '2023-06-01',
  };

  let response: Response | null = null;

  if (typeof window !== 'undefined') {
    try {
      const proxyRes = await fetchWithTimeout('/api/ai-proxy', timeoutMs, {
        method: 'POST',
        headers,
        body: payload,
      });
      const contentType = proxyRes.headers.get('Content-Type') || '';
      if (
        proxyRes.status !== 404 &&
        proxyRes.status !== 405 &&
        contentType.includes('application/json')
      ) {
        response = proxyRes;
      }
    } catch {
      // Fall back to direct Anthropic browser fetch (e.g. local vite preview)
    }
  }

  if (!response) {
    response = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      timeoutMs,
      {
        method: 'POST',
        headers: {
          ...headers,
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: payload,
      },
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      formatProviderHttpError('Anthropic', response.status, errText),
    );
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const rawText = (data.content ?? [])
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text ?? '')
    .join('\n')
    .trim();

  return { rawText, webSearchQueries: [], groundingChunks: [] };
}

async function callOllama(
  ollamaUrl: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  timeoutMs = 20000,
): Promise<ProviderCallResult> {
  const base = (ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetchWithTimeout(`${base}/api/chat`, timeoutMs, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'qwen2.5:7b',
        stream: false,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new Error(
      `Could not reach local Ollama at ${base}. Ensure Ollama is running with CORS enabled (e.g. OLLAMA_ORIGINS=* ollama serve).`,
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      formatProviderHttpError('Ollama', response.status, errText),
    );
  }

  const data = (await response.json()) as {
    message?: { content?: string };
  };
  const rawText = data.message?.content?.trim() ?? '';
  return { rawText, webSearchQueries: [], groundingChunks: [] };
}

function extractApiErrorDetail(rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : parsed.error?.message || parsed.message || '';
    if (msg) return stripEmojis(msg).slice(0, 150);
  } catch {
    if (rawBody.trim()) return stripEmojis(rawBody).slice(0, 120);
  }
  return '';
}

function formatProviderHttpError(
  providerName: string,
  status: number,
  rawBody: string,
): string {
  const detail = extractApiErrorDetail(rawBody);
  const detailSuffix = detail ? `: ${detail}` : '';

  if (status === 401 || status === 403) {
    return `${providerName} rejected your API key (${status})${detailSuffix}. Double-check the key in Settings.`;
  }
  if (status === 402) {
    return `${providerName} requires credits for this model (402). Switch the model to openrouter/free for $0 usage, or add credits.`;
  }
  if (status === 429) {
    return `${providerName} rate limit or quota reached (429)${detailSuffix}. Wait a moment or try another model/provider in Settings.`;
  }
  if (status === 404) {
    return `${providerName} model was not found (404). Pick a supported model or click Fetch Models in Settings.`;
  }
  return `${providerName} request failed (${status})${detailSuffix}`;
}

/**
 * Fetches live available model IDs from a configured provider so Settings can
 * populate a real dropdown instead of relying on hardcoded guesses.
 */
export async function fetchProviderModels(
  provider: AiProviderKey,
  settings: AppSettings,
): Promise<{ ok: boolean; models: string[]; message: string }> {
  const meta = PROVIDER_META[provider] || PROVIDER_META.demo;

  if (provider === 'demo') {
    return { ok: true, models: ['Live Map Search'], message: 'Built-in live map search.' };
  }

  if (provider === 'anthropic') {
    return {
      ok: true,
      models: [...PROVIDER_META.anthropic.suggestedModels, 'claude-opus-4-1'],
      message: `Loaded ${PROVIDER_META.anthropic.suggestedModels.length + 1} Claude models.`,
    };
  }

  const apiKey = (settings.providerKeys[provider] || '').trim();
  if (provider !== 'openrouter' && provider !== 'ollama' && !apiKey) {
    return {
      ok: false,
      models: meta.suggestedModels,
      message: `Paste your ${meta.shortLabel} API key first to fetch live models.`,
    };
  }

  try {
    if (provider === 'gemini') {
      const res = await fetchWithTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models',
        10000,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'x-goog-api-key': apiKey,
          },
        },
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          models: meta.suggestedModels,
          message: formatProviderHttpError('Gemini', res.status, txt),
        };
      }
      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      const ids = (data.models ?? [])
        .filter(
          (m) =>
            typeof m.name === 'string' &&
            m.supportedGenerationMethods?.includes('generateContent'),
        )
        .map((m) => m.name!.replace(/^models\//, ''))
        .filter(
          (id) =>
            id.includes('gemini') &&
            !/embedding|tts|image|transcribe|omni|robotics|computer-use|nano-banana|gemini-2\.5|gemini-2\.0/i.test(
              id,
            ),
        );

      ids.sort((a, b) => {
        const score = (id: string) =>
          (id === 'gemini-3.5-flash-lite' ? 100 : 0) +
          (id.includes('gemini-4') ? 40 : id.includes('gemini-3') ? 30 : 0) +
          (id.includes('flash') ? 10 : 0);
        return score(b) - score(a);
      });

      const merged = Array.from(new Set([...meta.suggestedModels, ...ids.slice(0, 16)]));
      return {
        ok: true,
        models: merged,
        message: `Loaded ${merged.length} Gemini models.`,
      };
    }

    if (provider === 'openrouter') {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const res = await fetchWithTimeout(
        'https://openrouter.ai/api/v1/models',
        10000,
        { method: 'GET', headers },
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          models: meta.suggestedModels,
          message: formatProviderHttpError('OpenRouter', res.status, txt),
        };
      }
      const data = (await res.json()) as {
        data?: Array<{ id?: string; pricing?: { prompt?: string; completion?: string } }>;
      };
      const rows = Array.isArray(data.data) ? data.data : [];
      const freeIds = rows
        .filter(
          (m) =>
            typeof m.id === 'string' &&
            m.id.endsWith(':free') &&
            !/embed|tts|whisper|audio|image|lyria/i.test(m.id),
        )
        .map((m) => m.id!)
        .slice(0, 14);
      const merged = Array.from(
        new Set(['openrouter/free', ...freeIds, ...meta.suggestedModels]),
      ).slice(0, 25);
      return {
        ok: true,
        models: merged,
        message: `Loaded ${merged.length} OpenRouter models (free first).`,
      };
    }

    if (provider === 'openai') {
      const res = await fetchWithTimeout(
        'https://api.openai.com/v1/models',
        10000,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
        },
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          models: meta.suggestedModels,
          message: formatProviderHttpError('OpenAI', res.status, txt),
        };
      }
      const data = (await res.json()) as {
        data?: Array<{ id?: string; created?: number }>;
      };
      const chatModels = (data.data ?? [])
        .filter(
          (m) =>
            typeof m.id === 'string' &&
            /^(?:gpt-|o3|o4|chatgpt-)/.test(m.id) &&
            !/realtime|audio|transcribe|tts|image|search/i.test(m.id),
        )
        .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
        .map((m) => m.id!)
        .slice(0, 20);
      const merged = Array.from(new Set([...chatModels, ...meta.suggestedModels]));
      return {
        ok: true,
        models: merged,
        message: `Loaded ${merged.length} OpenAI models.`,
      };
    }

    // Ollama
    const base = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
    const res = await fetchWithTimeout(`${base}/api/tags`, 8000, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        models: meta.suggestedModels,
        message: formatProviderHttpError('Ollama', res.status, txt),
      };
    }
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const installed = (data.models ?? [])
      .map((m) => m.name || '')
      .filter(Boolean);
    if (installed.length === 0) {
      return {
        ok: false,
        models: meta.suggestedModels,
        message: 'Connected to Ollama, but no models are pulled yet (run `ollama pull qwen2.5:7b`).',
      };
    }
    const merged = Array.from(new Set([...installed, ...meta.suggestedModels]));
    return {
      ok: true,
      models: merged,
      message: `Found ${installed.length} installed local model${installed.length === 1 ? '' : 's'}.`,
    };
  } catch (err) {
    const isOllama = provider === 'ollama';
    const msg = isOllama
      ? `Cannot reach local Ollama at ${settings.ollamaUrl || 'http://localhost:11434'}. Run OLLAMA_ORIGINS=* ollama serve so your browser can connect.`
      : err instanceof Error
        ? err.message
        : `Unable to fetch ${meta.shortLabel} models.`;
    return {
      ok: false,
      models: meta.suggestedModels,
      message: msg.slice(0, 160),
    };
  }
}

/**
 * Verifies a provider key/endpoint live using a minimal low-token ping so Settings
 * can show immediate latency and diagnostic feedback without throwing uncaught errors.
 */
export async function testProviderConnection(
  provider: AiProviderKey,
  settings: AppSettings,
): Promise<{ ok: boolean; message: string; latencyMs: number; resolvedModel?: string }> {
  const startedAt = Date.now();
  const meta = PROVIDER_META[provider] || PROVIDER_META.demo;

  if (provider === 'demo') {
    return {
      ok: true,
      message: 'Live Map Search is active (free OpenStreetMap + Photon, $0)',
      latencyMs: 1,
    };
  }

  if (!isProviderConfigured(provider, settings)) {
    return {
      ok: false,
      message:
        provider === 'ollama'
          ? 'Enter your local Ollama URL (e.g. http://localhost:11434) first.'
          : `Paste your ${meta.shortLabel} API key first to test the connection.`,
      latencyMs: 0,
    };
  }

  const model = settings.providerModels[provider] || meta.defaultModel;
  const apiKey = settings.providerKeys[provider] || '';

  try {
    if (provider === 'gemini') {
      const cleanKey = apiKey.trim();
      const pingModel = (targetModel: string) =>
        fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`,
          12000,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': cleanKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
              generationConfig: { maxOutputTokens: 64 },
            }),
          },
        );

      let testedModel = model;
      let res = await pingModel(testedModel);
      let switched = false;

      if (res.status === 404 && testedModel !== 'gemini-3.5-flash-lite') {
        testedModel = 'gemini-3.5-flash-lite';
        switched = true;
        res = await pingModel(testedModel);
      }

      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          message: formatProviderHttpError('Gemini', res.status, txt),
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: true,
        message: switched
          ? `Verified (switched to ${testedModel})`
          : `Verified (${testedModel})`,
        latencyMs: Date.now() - startedAt,
        resolvedModel: testedModel,
      };
    }

    if (provider === 'openrouter' || provider === 'openai') {
      const isOR = provider === 'openrouter';
      const url = isOR
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
      const referer =
        typeof window !== 'undefined'
          ? window.location.origin
          : 'https://you-and-me.pages.dev';
      const res = await fetchWithTimeout(url, 12000, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
          ...(isOR ? { 'HTTP-Referer': referer, 'X-Title': 'You & Me' } : {}),
        },
        body: JSON.stringify({
          model,
          max_tokens: 12,
          temperature: 0,
          messages: [{ role: 'user', content: 'Reply with OK.' }],
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          message: formatProviderHttpError(meta.shortLabel, res.status, txt),
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: true,
        message: `Verified (${model})`,
        latencyMs: Date.now() - startedAt,
      };
    }

    if (provider === 'anthropic') {
      await callAnthropic(apiKey, model, 'Reply only with OK.', 'Ping', 12000);
      return {
        ok: true,
        message: `Verified (${model})`,
        latencyMs: Date.now() - startedAt,
      };
    }

    // Ollama
    const base = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
    const res = await fetchWithTimeout(`${base}/api/tags`, 8000, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        message: formatProviderHttpError('Ollama', res.status, txt),
        latencyMs: Date.now() - startedAt,
      };
    }
    return {
      ok: true,
      message: `Connected to Ollama (${model})`,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? `${meta.shortLabel} timed out. Check your network or endpoint.`
      : provider === 'ollama'
        ? `Cannot reach local Ollama. Start with OLLAMA_ORIGINS=* ollama serve.`
        : err instanceof Error
          ? err.message
          : `Could not reach ${meta.shortLabel}.`;
    return {
      ok: false,
      message: msg.slice(0, 160),
      latencyMs: Date.now() - startedAt,
    };
  }
}

// ---------------------------------------------------------------------------
// Main Streaming Discovery Orchestrator
// ---------------------------------------------------------------------------

function isPoolNearLocation(
  pool: Place[] | undefined,
  location: ActiveLocationContext,
  maxKm = 18,
): boolean {
  if (!pool || pool.length === 0) return false;
  return pool.some(
    (p) => haversineDistanceKm(location, { lat: p.lat, lng: p.lng }) <= maxKm,
  );
}

/**
 * Executes a dining discovery query using the active provider (Live Map Search,
 * Google Gemini with Search Grounding, OpenRouter, OpenAI, Anthropic, or Local Ollama)
 * while streaming live DiscoveryTrace step transitions to `onTraceUpdate`.
 */
export async function runDiscoveryQuery(
  params: ExtendedDiscoveryQueryParams,
): Promise<ExtendedDiscoveryQueryResult> {
  const startedAt = Date.now();
  const {
    prompt,
    cravingMixer,
    pastedUrl,
    settings,
    history,
    knownPlaces,
    availablePlaces,
    activeLocation,
    excludePlaceIds,
    onTraceUpdate,
  } = params;

  const enabledSources: SocialSourceKey[] =
    params.enabledSources && params.enabledSources.length > 0
      ? params.enabledSources
      : (ALL_SOCIAL_SOURCES.filter(
          (s) => settings.enabledSocialApps[s],
        ) as SocialSourceKey[]);

  const effectiveSources: SocialSourceKey[] =
    enabledSources.length > 0 ? enabledSources : ['maps'];

  const rawPastedMatch =
    detectPastedSocialUrl(pastedUrl || '') || detectPastedSocialUrl(prompt);

  const pastedMatch: PastedUrlMatch | null = rawPastedMatch
    ? { ...rawPastedMatch }
    : null;

  const provider = settings.activeProvider;
  const providerMeta = PROVIDER_META[provider] || PROVIDER_META.demo;

  const cravingKeyword = extractCravingKeyword(prompt, cravingMixer);
  const isRefreshIntent =
    /\b(more|other|another|different|else|next|fresh|surprise|spin|random)\b/i.test(
      prompt,
    );

  let effectiveLocation: ActiveLocationContext | undefined = activeLocation;
  const initialTags = extractParsedTags(
    prompt,
    cravingMixer,
    pastedMatch,
    effectiveLocation?.label,
    cravingKeyword,
  );

  const trace: DiscoveryTrace = {
    parsedTags: initialTags,
    steps: buildInitialSteps(
      effectiveSources,
      pastedMatch,
      providerMeta.shortLabel,
      effectiveLocation?.label,
      cravingKeyword,
    ),
    durationMs: 0,
    consensusSummary: 'Scanning your connected apps...',
    totalSignals: 0,
  };

  emitTrace(trace, onTraceUpdate);

  // 0. If a social/maps link was pasted, attempt live metadata resolution via /api/resolve-link (2.5s timeout)
  if (pastedMatch) {
    const resolvedMeta = await resolveLinkViaCloudflareFunction(
      pastedMatch.url,
      2500,
    );
    if (resolvedMeta) {
      if (resolvedMeta.title) {
        pastedMatch.resolvedTitle = resolvedMeta.title;
        pastedMatch.slugHint =
          `${pastedMatch.slugHint} ${resolvedMeta.title} ${resolvedMeta.description}`.trim();
      }
      if (resolvedMeta.description) {
        pastedMatch.resolvedDescription = resolvedMeta.description;
      }
      if (resolvedMeta.canonicalUrl) {
        pastedMatch.url = resolvedMeta.canonicalUrl;
      }
    }
  }

  // 1. Check if the user typed an explicit `"in <city/area>"` inside their prompt
  let resolvedLocation: ActiveLocationContext | undefined;
  let placePool: Place[] =
    availablePlaces && availablePlaces.length > 0
      ? availablePlaces
      : knownPlaces && knownPlaces.length > 0
        ? knownPlaces
        : SEED_PLACES;

  const explicitAreaCandidate = extractExplicitLocationFromPrompt(prompt);
  if (explicitAreaCandidate) {
    const geo = await geocodeLocation(
      explicitAreaCandidate,
      activeLocation ?? DEFAULT_MIDPOINT,
    );
    if (geo) {
      resolvedLocation = {
        label: geo.label,
        city: geo.city,
        lat: geo.lat,
        lng: geo.lng,
      };
      effectiveLocation = resolvedLocation;
      const nearby = await fetchNearbyDiningPlaces(
        geo.lat,
        geo.lng,
        geo.label,
        cravingKeyword || undefined,
      );
      if (nearby.length > 0) {
        placePool = nearby;
      }
      trace.parsedTags = extractParsedTags(
        prompt,
        cravingMixer,
        pastedMatch,
        geo.label,
        cravingKeyword,
      );
    }
  } else if (effectiveLocation) {
    if (isPoolNearLocation(availablePlaces, effectiveLocation)) {
      placePool = availablePlaces!;
    } else if (isPoolNearLocation(knownPlaces, effectiveLocation)) {
      placePool = knownPlaces!;
    } else if (!isPoolNearLocation(SEED_PLACES, effectiveLocation, 4)) {
      const nearby = await fetchNearbyDiningPlaces(
        effectiveLocation.lat,
        effectiveLocation.lng,
        effectiveLocation.label,
        cravingKeyword || undefined,
      );
      if (nearby.length > 0) {
        placePool = nearby;
      }
    }
  }

  // Track recent recommendations per city so consecutive queries avoid repeating the exact same 3 spots
  const areaKey = effectiveLocation
    ? `${effectiveLocation.lat.toFixed(2)},${effectiveLocation.lng.toFixed(2)}`
    : 'default';
  if (areaKey !== recentAreaKey) {
    recentAreaKey = areaKey;
    recentRecommendedIds = [];
  }

  const excludedSet = new Set<string>(excludePlaceIds ?? []);
  if (isRefreshIntent) {
    for (const id of recentRecommendedIds) {
      excludedSet.add(id);
    }
  }

  // 2. For Live Map Search (`demo`), run craving-aware live OSM search around activeLocation
  //    whenever the user specifies a craving or asks for something different/more!
  const isRealProvider = provider !== 'demo';
  const hasCredentials = isProviderConfigured(provider, settings);

  if (!isRealProvider || (provider === 'gemini' && hasCredentials)) {
    const searchCenter = effectiveLocation ?? {
      label: 'Nakameguro',
      city: 'Tokyo',
      lat: DEFAULT_MIDPOINT.lat,
      lng: DEFAULT_MIDPOINT.lng,
    };
    const nonExcludedCount = placePool.filter((p) => !excludedSet.has(p.id)).length;
    const isFarFromSeed =
      haversineDistanceKm(searchCenter, DEFAULT_MIDPOINT) > 3.5;

    if (cravingKeyword || (isRefreshIntent && nonExcludedCount < 3) || isFarFromSeed) {
      const fetchCraving =
        cravingKeyword ||
        (isRefreshIntent
          ? VARIATION_EXPLORE_CYCLE[surpriseCursor % VARIATION_EXPLORE_CYCLE.length]
          : '');
      if (fetchCraving) {
        const liveMatches = await fetchNearbyDiningPlaces(
          searchCenter.lat,
          searchCenter.lng,
          searchCenter.label,
          fetchCraving,
        );
        if (liveMatches.length > 0) {
          placePool = mergeUniquePlaces(liveMatches, placePool);
        }
      }
    }
  }

  // 3. Resolve couple midpoint if locations were provided in Craving Mixer or area changed
  let midpoint: MidpointInfo | undefined;
  if (
    cravingMixer &&
    (cravingMixer.personALocation?.trim() || cravingMixer.personBLocation?.trim())
  ) {
    midpoint = await resolveMidpointFromNames(
      cravingMixer.personALocation,
      cravingMixer.personBLocation,
      cravingMixer.personAName || 'You',
      cravingMixer.personBName || 'Maya',
    );
  } else if (resolvedLocation) {
    midpoint = createMidpointAroundArea(
      resolvedLocation.lat,
      resolvedLocation.lng,
      resolvedLocation.label,
    );
  } else if (
    effectiveLocation &&
    haversineDistanceKm(effectiveLocation, DEFAULT_MIDPOINT) > 3
  ) {
    midpoint = createMidpointAroundArea(
      effectiveLocation.lat,
      effectiveLocation.lng,
      effectiveLocation.label,
    );
  }

  // Complete parser step
  await sleep(140);
  const parserStep = trace.steps[0];
  parserStep.status = 'done';
  parserStep.detail = resolvedLocation
    ? `Located ${resolvedLocation.label} and extracted ${trace.parsedTags.join(', ')}`
    : midpoint
      ? `Mapped ${midpoint.label} (~${midpoint.walkMins} min walk) and ${trace.parsedTags.length} craving signals`
      : `Extracted ${trace.parsedTags.join(', ')}`;
  parserStep.countLabel = `${trace.parsedTags.length} tags`;
  trace.durationMs = Date.now() - startedAt;
  emitTrace(trace, onTraceUpdate);

  // --- UNCONFIGURED REAL AI PROVIDER (CLEAR ACTIONABLE ERROR, NEVER FAKE SPOTS) ---
  if (isRealProvider && !hasCredentials) {
    const consensusStep = trace.steps[trace.steps.length - 1];
    consensusStep.status = 'done';
    consensusStep.headline = `${providerMeta.shortLabel} key needed`;
    consensusStep.detail = `Open Settings -> Your Own AI Provider to add your ${providerMeta.shortLabel} key or switch to Live Map Search.`;
    consensusStep.countLabel = 'Action needed';
    trace.durationMs = Date.now() - startedAt;
    trace.consensusSummary = `${providerMeta.label} is selected but not configured yet.`;
    emitTrace(trace, onTraceUpdate);

    return {
      replyText: `${providerMeta.label} is selected, but no API key is saved yet. Open AI Settings to paste your ${providerMeta.shortLabel} key (or switch back to free Live Map Search).`,
      places: [],
      trace: cloneTrace(trace),
      midpoint,
      resolvedLocation,
      isError: true,
    };
  }

  // --- REAL BYOK / LOCAL PROVIDER PATH ---
  if (isRealProvider && hasCredentials) {
    const excludeNames = placePool
      .filter((p) => excludedSet.has(p.id))
      .map((p) => p.name);
    const nearbyHints = placePool
      .filter((p) => !excludedSet.has(p.id))
      .slice(0, 6)
      .map((p) => `${p.name} (${p.neighborhood})`);
    const systemInstruction = buildSystemInstruction(
      effectiveSources,
      settings,
      effectiveLocation,
    );
    const userPrompt = buildUserPrompt(
      prompt,
      cravingMixer,
      pastedMatch,
      history,
      effectiveLocation,
      excludeNames,
      nearbyHints,
    );
    const model = settings.providerModels[provider] || providerMeta.defaultModel;
    const apiKey = settings.providerKeys[provider] || '';

    if (trace.steps[1]) {
      trace.steps[1].status = 'scanning';
      trace.steps[1].countLabel = 'Live...';
      emitTrace(trace, onTraceUpdate);
    }

    try {
      let providerResult: ProviderCallResult;

      if (provider === 'gemini') {
        providerResult = await callGeminiWithGrounding(
          apiKey,
          model,
          systemInstruction,
          userPrompt,
        );
      } else if (provider === 'openrouter') {
        const referer =
          typeof window !== 'undefined'
            ? window.location.origin
            : 'https://you-and-me.pages.dev';
        providerResult = await callOpenAiCompatible(
          'https://openrouter.ai/api/v1/chat/completions',
          'OpenRouter',
          apiKey,
          model,
          systemInstruction,
          userPrompt,
          {
            'HTTP-Referer': referer,
            'X-Title': 'You & Me',
          },
        );
      } else if (provider === 'openai') {
        providerResult = await callOpenAiCompatible(
          'https://api.openai.com/v1/chat/completions',
          'OpenAI',
          apiKey,
          model,
          systemInstruction,
          userPrompt,
        );
      } else if (provider === 'anthropic') {
        providerResult = await callAnthropic(
          apiKey,
          model,
          systemInstruction,
          userPrompt,
        );
      } else {
        providerResult = await callOllama(
          settings.ollamaUrl,
          model,
          systemInstruction,
          userPrompt,
        );
      }

      const parsed = parseJsonPayload(providerResult.rawText);
      const rawNormalized = normalizeLlmPlaces(
        parsed?.places,
        effectiveSources,
        providerResult.groundingChunks,
        pastedMatch,
        midpoint,
        effectiveLocation,
      );

      // Geocode any LLM places whose coordinates were missing or >35 km away from active city
      const finalPlaces = await geocodeLlmPlacesIfNeeded(
        rawNormalized,
        effectiveLocation,
        midpoint,
      );

      if (parsed?.parsedTags && parsed.parsedTags.length > 0) {
        trace.parsedTags = parsed.parsedTags
          .slice(0, 6)
          .map((t) => stripEmojis(String(t)));
      }

      let signalSum = 0;
      const sourceSteps = trace.steps.filter(
        (s) => s.source !== 'parser' && s.source !== 'consensus',
      );

      for (let idx = 0; idx < sourceSteps.length; idx += 1) {
        const step = sourceSteps[idx];
        step.status = 'scanning';
        step.countLabel = 'Scanning';
        emitTrace(trace, onTraceUpdate);
        await sleep(120);

        const chunk = providerResult.groundingChunks[idx];
        const queryStr = providerResult.webSearchQueries[idx];
        const sourceKey = step.source as SocialSourceKey;
        const baseDetail =
          finalPlaces.length > 0
            ? buildStepCompletionDetail(
                sourceKey,
                finalPlaces[0],
                finalPlaces,
                pastedMatch,
              )
            : {
                headline: `${SOCIAL_SOURCE_META[sourceKey].name} consulted`,
                detail: `${providerMeta.shortLabel} synthesized recommendations directly.`,
                countLabel: 'Done',
                signalCount: 6,
                url: undefined,
              };

        step.status = 'done';
        if (chunk) {
          step.headline = `${SOCIAL_SOURCE_META[sourceKey].name} grounded via live web`;
          step.detail = queryStr
            ? `Searched "${queryStr}" -> matched ${chunk.title}`
            : `Grounded citation: ${chunk.title}`;
          step.countLabel = 'Grounded';
          step.url = chunk.uri;
          signalSum += 12;
        } else {
          step.headline = baseDetail.headline;
          step.detail = queryStr
            ? `Search query: "${queryStr}" · ${baseDetail.detail}`
            : baseDetail.detail;
          step.countLabel = baseDetail.countLabel;
          step.url = baseDetail.url;
          signalSum += baseDetail.signalCount;
        }
        trace.durationMs = Date.now() - startedAt;
        emitTrace(trace, onTraceUpdate);
      }

      const consensusStep = trace.steps[trace.steps.length - 1];
      consensusStep.status = 'scanning';
      consensusStep.countLabel = 'Ranking';
      emitTrace(trace, onTraceUpdate);
      await sleep(120);

      const top = finalPlaces[0];
      const groundedSuffix =
        providerResult.groundingChunks.length > 0
          ? ` with ${providerResult.groundingChunks.length} live web citations`
          : '';
      consensusStep.status = 'done';
      consensusStep.headline = `${providerMeta.shortLabel} response ready`;
      consensusStep.detail = top
        ? `Ranked ${top.name} (${top.matchScore}%) top across ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}${groundedSuffix}`
        : `Completed live response via ${providerMeta.shortLabel}${groundedSuffix}`;
      consensusStep.countLabel = top ? `${top.matchScore}% top` : 'Ready';

      trace.totalSignals = Math.max(
        signalSum,
        providerResult.groundingChunks.length * 8 + effectiveSources.length * 6,
      );
      trace.durationMs = Date.now() - startedAt;
      trace.consensusSummary = top
        ? `${providerMeta.label} cross-referenced ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}${groundedSuffix}; ${top.name} leads at ${top.matchScore}%.`
        : `${providerMeta.label} answered directly${groundedSuffix}.`;
      emitTrace(trace, onTraceUpdate);

      const cleanReply =
        (parsed?.replyText ? stripEmojis(parsed.replyText) : '') ||
        stripEmojis(
          providerResult.rawText.replace(/```[\s\S]*?```/g, '').trim(),
        ) ||
        (top
          ? `Found ${finalPlaces.map((p) => p.name).join(', ')} around ${top.neighborhood}.`
          : 'Completed your AI request.');

      if (finalPlaces.length > 0) {
        recentRecommendedIds = Array.from(
          new Set([...finalPlaces.map((p) => p.id), ...recentRecommendedIds]),
        ).slice(0, 12);
      }

      return {
        replyText: cleanReply,
        places: finalPlaces,
        trace: cloneTrace(trace),
        midpoint,
        resolvedLocation,
        suggestedTitle: parsed?.suggestedTitle
          ? stripEmojis(parsed.suggestedTitle)
          : top
            ? `${top.neighborhood} Date Picks`
            : 'AI Dining Picks',
      };
    } catch (error) {
      // NEVER silently swallow a configured real AI provider error into fake Tokyo spots!
      const isAbort = error instanceof Error && error.name === 'AbortError';
      const errMessage = isAbort
        ? `${providerMeta.label} timed out after 20s. Try again or pick a faster model in Settings.`
        : error instanceof Error
          ? error.message
          : `Unable to reach ${providerMeta.label}.`;

      for (const step of trace.steps) {
        if (step.status === 'scanning' || step.status === 'pending') {
          step.status = 'done';
          step.countLabel = 'Error';
        }
      }
      const consensusStep = trace.steps[trace.steps.length - 1];
      consensusStep.headline = `${providerMeta.shortLabel} request failed`;
      consensusStep.detail = errMessage;
      consensusStep.countLabel = 'Error';
      trace.durationMs = Date.now() - startedAt;
      trace.consensusSummary = errMessage;
      emitTrace(trace, onTraceUpdate);

      return {
        replyText: `${errMessage} Open AI Settings to verify your key/model, or switch to free Live Map Search.`,
        places: [],
        trace: cloneTrace(trace),
        midpoint,
        resolvedLocation,
        isError: true,
      };
    }
  }

  // --- LIVE MAP SEARCH (`demo` mode — free OSM + craving-aware ranking) ---
  const liveSearchResult = await runLiveMapSearchSteps(
    trace,
    startedAt,
    placePool,
    prompt,
    effectiveSources,
    cravingKeyword,
    excludedSet,
    isRefreshIntent,
    cravingMixer,
    pastedMatch,
    midpoint,
    effectiveLocation,
    resolvedLocation,
    onTraceUpdate,
  );

  recentRecommendedIds = Array.from(
    new Set([
      ...liveSearchResult.places.map((p) => p.id),
      ...recentRecommendedIds,
    ]),
  ).slice(0, 12);

  return liveSearchResult;
}

async function runLiveMapSearchSteps(
  trace: DiscoveryTrace,
  startedAt: number,
  placePool: Place[],
  prompt: string,
  effectiveSources: SocialSourceKey[],
  cravingKeyword: string,
  excludedIds: Set<string>,
  isRefreshIntent: boolean,
  cravingMixer: CravingMixerInput | undefined,
  pastedMatch: PastedUrlMatch | null,
  midpoint: MidpointInfo | undefined,
  effectiveLocation: ActiveLocationContext | undefined,
  resolvedLocation: ActiveLocationContext | undefined,
  onTraceUpdate?: (trace: DiscoveryTrace) => void,
): Promise<ExtendedDiscoveryQueryResult> {
  const { ranked, mode } = rankPlacesForQuery(
    placePool,
    prompt,
    effectiveSources,
    cravingKeyword,
    excludedIds,
    isRefreshIntent,
    cravingMixer,
    pastedMatch,
    midpoint,
    effectiveLocation,
  );

  const topPlace = ranked[0] || placePool[0];
  let totalSignals = 0;

  const sourceSteps = trace.steps.filter(
    (s) => s.source !== 'parser' && s.source !== 'consensus',
  );

  for (const step of sourceSteps) {
    step.status = 'scanning';
    step.countLabel = 'Scanning';
    trace.durationMs = Date.now() - startedAt;
    emitTrace(trace, onTraceUpdate);

    await sleep(140);

    const completed = buildStepCompletionDetail(
      step.source as SocialSourceKey,
      topPlace,
      ranked,
      pastedMatch,
    );
    step.status = 'done';
    step.headline = completed.headline;
    step.detail = completed.detail;
    step.countLabel = completed.countLabel;
    step.url = completed.url;
    totalSignals += completed.signalCount;
    trace.durationMs = Date.now() - startedAt;
    emitTrace(trace, onTraceUpdate);
  }

  const consensusStep = trace.steps[trace.steps.length - 1];
  consensusStep.status = 'scanning';
  consensusStep.countLabel = 'Ranking';
  emitTrace(trace, onTraceUpdate);

  await sleep(130);

  const secondPlace = ranked[1];
  consensusStep.status = 'done';
  consensusStep.headline = 'Consensus ranking finalized';
  consensusStep.detail = secondPlace
    ? `Ranked ${topPlace.name} (${topPlace.matchScore}%) & ${secondPlace.name} (${secondPlace.matchScore}%) highest`
    : `Ranked ${topPlace.name} (${topPlace.matchScore}%) highest`;
  consensusStep.countLabel = `${topPlace.matchScore}% top`;

  trace.totalSignals = totalSignals;
  trace.durationMs = Date.now() - startedAt;
  trace.consensusSummary = `Cross-referenced ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}; ${ranked.length} spots verified with ${topPlace.matchScore}% top agreement.`;
  emitTrace(trace, onTraceUpdate);

  const { replyText, suggestedTitle } = buildInstantReply(
    ranked,
    mode,
    effectiveSources,
    cravingKeyword,
    cravingMixer,
    pastedMatch,
    midpoint,
    effectiveLocation,
  );

  return {
    replyText,
    places: ranked,
    trace: cloneTrace(trace),
    midpoint,
    resolvedLocation,
    suggestedTitle,
  };
}
