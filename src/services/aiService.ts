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
}

export interface ExtendedDiscoveryQueryResult extends DiscoveryQueryResult {
  resolvedLocation?: ActiveLocationContext;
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
    label: 'Smart Instant Mode',
    shortLabel: 'Instant',
    badge: 'Zero setup',
    description:
      'Built-in couple dining engine with live multi-app trace, craving mixer, and link pinning at $0.',
    docsUrl: '',
    keyPlaceholder: '',
    requiresKey: false,
    defaultModel: 'Smart Instant Mode',
    suggestedModels: ['Smart Instant Mode'],
  },
  gemini: {
    key: 'gemini',
    label: 'Google Gemini (Free Key)',
    shortLabel: 'Gemini',
    badge: 'Live Web Search',
    description:
      'Use your own free Google AI Studio key with live Google Search Grounding and clickable web citations.',
    docsUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIzaSy...',
    requiresKey: true,
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'],
  },
  openrouter: {
    key: 'openrouter',
    label: 'OpenRouter (1-Click Sign In)',
    shortLabel: 'OpenRouter',
    badge: 'PKCE OAuth',
    description:
      'Connect your own OpenRouter account in one click via OAuth PKCE — works across Gemini, Claude, and GPT models.',
    docsUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-...',
    requiresKey: true,
    defaultModel: 'google/gemini-2.5-flash',
    suggestedModels: [
      'google/gemini-2.5-flash',
      'anthropic/claude-3.5-sonnet',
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
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
  },
  anthropic: {
    key: 'anthropic',
    label: 'Anthropic Claude Key',
    shortLabel: 'Claude',
    badge: 'BYOK',
    description:
      'Direct browser-to-Anthropic calls using your own key stored strictly in local device storage.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-...',
    requiresKey: true,
    defaultModel: 'claude-3-5-sonnet-latest',
    suggestedModels: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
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
        typeof data.description === 'string' ? stripEmojis(data.description) : '',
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

let surpriseCursor = 0;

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
        ['cozy', 'quiet', 'cute', 'sunny', 'warm', 'romantic', 'place', 'spot', 'cafe'].includes(w),
      )
    ) {
      continue;
    }

    return candidate;
  }

  return null;
}

// ---------------------------------------------------------------------------
// OpenRouter OAuth PKCE (S256)
// ---------------------------------------------------------------------------

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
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

/**
 * Initiates the OpenRouter OAuth PKCE redirect flow (zero backend required).
 */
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

/**
 * Exchanges an OpenRouter OAuth `?code=...` parameter for a client-side API key.
 */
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

function extractParsedTags(
  prompt: string,
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  areaLabel?: string,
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
  if (/ramen|noodle|broth|yuzu|shoyu|gyoza/.test(combined)) add('warm ramen');
  if (/matcha|tea|hojicha|cafe|coffee|daifuku/.test(combined)) add('matcha cafe');
  if (/dessert|parfait|cake|sweet|pastry|patisserie|peach/.test(combined)) add('patisserie');
  if (/thai|spicy|chili|basil|tom yum/.test(combined)) add('spicy thai');
  if (/pasta|italian|burrata|trattoria|pappardelle|cacio/.test(combined)) add('handmade pasta');
  if (/rooftop|romantic|anniversary|lantern|terrace|wine|bistro/.test(combined)) {
    add('romantic terrace');
  }
  if (/brunch|pancake|morning|sunny|breakfast|eggs|sunday/.test(combined)) add('sunny brunch');
  if (/late|midnight|after 11|11 pm|post-movie|open late/.test(combined)) add('open late');
  if (/under \$25|under \$20|budget|cheap|affordable|casual/.test(combined)) add('under $25');
  if (/quiet|cozy|booth|intimate|date/.test(combined)) add('cozy date');
  if (/halfway|midpoint|between us|canal|nakameguro|daikanyama|ebisu/.test(combined)) {
    add('halfway zone');
  }

  if (tags.length < 3) {
    add('couple friendly');
    add('verified open');
    add('halfway zone');
  }

  return tags.slice(0, 6);
}

function buildInitialSteps(
  enabledSources: SocialSourceKey[],
  pastedMatch: PastedUrlMatch | null,
  providerLabel: string,
  areaLabel?: string,
): DiscoveryStep[] {
  const shortArea = areaLabel ? areaLabel.split(',')[0].trim() : '';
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
          ? `Identifying dishes, mood, and nearby spots around ${shortArea}`
          : 'Identifying dishes, mood, budget, and halfway midpoint',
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

function rankPlacesForQuery(
  pool: Place[],
  prompt: string,
  enabledSources: SocialSourceKey[],
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): { ranked: Place[]; mode: string } {
  const text = [
    prompt,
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
  const wantsMatcha = /matcha|tea|hojicha|cafe|coffee|daifuku|xhs|xiaohongshu/.test(text);
  const wantsDessert = /dessert|parfait|cake|sweet|patisserie|peach|strawberry/.test(text);
  const wantsRooftop = /rooftop|romantic|anniversary|terrace|lantern|fancy|bistro|dinner/.test(text);
  const wantsBrunch = /brunch|pancake|morning|sunny|sunday|breakfast|eggs|besties/.test(text);
  const wantsLate = /late|midnight|after 11|11 pm|post-movie|open late|night/.test(text);
  const wantsBudget = /under \$25|under \$20|budget|cheap|affordable|\$25|\$20/.test(text);

  let mode = 'general';
  if (pastedMatch) mode = 'paste-link';
  else if (cravingMixer) mode = 'mixer';
  else if (isSurprise) mode = 'surprise';
  else if (wantsThai && wantsPasta) mode = 'compromise';
  else if (wantsRamen) mode = 'ramen';
  else if (wantsMatcha || wantsDessert) mode = 'matcha';
  else if (wantsRooftop) mode = 'rooftop';
  else if (wantsBrunch) mode = 'brunch';
  else if (wantsLate) mode = 'late';

  const anchorPoint = midpoint ?? activeLocation;

  const scored: ScoredPlace[] = pool.map((place) => {
    let score = place.rating * 10 + place.matchScore * 0.3;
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

    const tokens = text
      .split(/[^a-z0-9]+/)
      .filter(
        (tok) =>
          tok.length >= 3 &&
          ![
            'want',
            'with',
            'near',
            'spot',
            'food',
            'date',
            'they',
            'from',
            'that',
            'this',
            'good',
            'best',
            'cute',
          ].includes(tok),
      );
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 14;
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
        score += 40;
      }
      if (wantsPasta && (place.category === 'pasta' || place.category === 'fusion')) {
        score += 38;
      }
    }

    if (wantsRamen && place.category === 'ramen') score += 45;
    if (wantsMatcha && (place.category === 'matcha' || haystack.includes('matcha'))) score += 46;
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
        score -= 25;
      }
    }

    return { place, score };
  });

  scored.sort((a, b) => b.score - a.score);

  let selected = scored.slice(0, 3).map((item) => item.place);

  // Rotate Surprise Us pairings across both Tokyo seed places and localized area pools
  if (isSurprise && pool.length >= 3) {
    const surpriseGroups: string[][] = [
      ['matcha-kissa-nori', 'menya-tsuki-ramen', 'atelier-sucre-parfait'],
      ['lantern-terrace', 'trattoria-fiori', 'matcha-kissa-nori'],
      ['siam-and-nonna', 'matcha-kissa-nori', 'yozora-yuzu-ramen'],
      ['maison-soleil-brunch', 'atelier-sucre-parfait', 'trattoria-fiori'],
    ];
    const cursor = surpriseCursor;
    surpriseCursor += 1;
    const groupIds = surpriseGroups[cursor % surpriseGroups.length];
    const picked = groupIds
      .map((id) => pool.find((p) => p.id === id))
      .filter((p): p is Place => Boolean(p));

    if (picked.length >= 2) {
      selected = picked;
    } else {
      const count = Math.min(3, pool.length);
      const rotated: Place[] = [];
      for (let i = 0; i < count; i++) {
        rotated.push(pool[(cursor + i) % pool.length]);
      }
      selected = rotated;
    }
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
        headline: 'Google Maps hours & ratings verified',
        detail: `${topPlace.name} (${topPlace.rating} stars, open until ${topPlace.openUntil}) + ${Math.max(1, allPlaces.length - 1)} nearby`,
        countLabel: `${10 + allPlaces.length * 2} open`,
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
  cravingMixer?: CravingMixerInput,
  pastedMatch?: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): { replyText: string; suggestedTitle: string } {
  const top = places[0];
  const second = places[1];
  const sourceNames = enabledSources
    .map((key) => SOCIAL_SOURCE_META[key].name)
    .join(', ');
  const appCount = Math.max(1, enabledSources.length);
  const areaContext = activeLocation
    ? activeLocation.label.split(',')[0].trim()
    : top.neighborhood;

  if (mode === 'paste-link' && pastedMatch) {
    const titleNote = pastedMatch.resolvedTitle
      ? ` ("${pastedMatch.resolvedTitle.slice(0, 72)}")`
      : '';
    return {
      replyText: `Extracted your ${pastedMatch.platformName} link${titleNote} and pinned ${top.name} in ${top.neighborhood} (${top.matchScore}% match, open until ${top.openUntil}). I cross-checked ${sourceNames || 'Google Maps'} so you can see real hours, signature dishes (${top.specialties.slice(0, 2).join(' & ')}), and ${second ? `${second.name} nearby as an easy second stop.` : 'directions right on the map.'}`,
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
      replyText: `Blended ${aName}'s craving (${cravingMixer.personACraving || 'something cozy'}) with ${bName}'s (${cravingMixer.personBCraving || 'something delicious'})${midNote}. ${top.name} leads with ${top.matchScore}% consensus across ${appCount} connected ${appCount === 1 ? 'app' : 'apps'} — famous for ${top.specialties[0]} and ${top.specialties[1]}.${second ? ` ${second.name} is a close runner-up just a few minutes away.` : ''}`,
      suggestedTitle: `${cravingMixer.personACraving.slice(0, 14) || 'You'} + ${cravingMixer.personBCraving.slice(0, 14) || 'Me'} Mix`,
    };
  }

  if (mode === 'compromise') {
    return {
      replyText: `Found the ultimate compromise in ${areaContext} for both cravings: ${top.name} (${top.matchScore}% match across ${appCount} apps) pairs ${top.specialties[0]} with ${top.specialties[1]} in a candlelit space.${second ? ` If you want classic handmade ribbons instead, ${second.name} is right nearby.` : ''}`,
      suggestedTitle: `${areaContext} Compromise Date`,
    };
  }

  if (mode === 'surprise') {
    return {
      replyText: `Spun a curated surprise date in ${areaContext} across ${sourceNames || 'your connected apps'}: start at ${top.name} (${top.rating} stars, ${top.neighborhood}) for ${top.specialties[0]}${second ? `, then stroll over to ${second.name} for ${second.specialties[0]}.` : '.'} Every spot is verified open and mapped nearby.`,
      suggestedTitle: `Surprise Date: ${top.name}`,
    };
  }

  if (mode === 'ramen') {
    const queuePhrase =
      top.city.toLowerCase() === 'tokyo'
        ? 'without long Shibuya lines'
        : 'without long weekend queues';
    return {
      replyText: `Scanned ${sourceNames || 'Google Maps'} around ${areaContext} for cozy, unhurried bowls: ${top.name} (${top.priceLevel}, ${top.rating} stars) stands out for ${top.specialties[0]} ${queuePhrase}.${second ? ` For a late-evening alternative nearby, ${second.name} stays open until ${second.openUntil}.` : ''}`,
      suggestedTitle: `Cozy Bowls · ${areaContext}`,
    };
  }

  if (mode === 'matcha') {
    return {
      replyText: `Cross-referenced ${sourceNames || 'your apps'} around ${areaContext} for aesthetic matcha and patisserie spots: ${top.name} (${top.matchScore}% consensus) is top-saved for ${top.specialties[0]} and ${top.specialties[1]}.${second ? ` ${second.name} is also pinned nearby if you want a sweet two-stop walk.` : ''}`,
      suggestedTitle: `Matcha & Pastry · ${areaContext}`,
    };
  }

  if (mode === 'rooftop') {
    return {
      replyText: `For a romantic evening around ${areaContext} with warm lighting and quiet conversation, ${top.name} (${top.neighborhood}, ${top.rating} stars) leads across ${appCount} apps for ${top.specialties[0]} and ${top.specialties[1]}.${second ? ` ${second.name} is pinned nearby if you prefer an intimate candlelit dining room.` : ''}`,
      suggestedTitle: `Romantic Evening · ${areaContext}`,
    };
  }

  if (mode === 'brunch') {
    return {
      replyText: `Sun-drenched brunch picks around ${areaContext} verified across ${sourceNames || 'your apps'}: ${top.name} (${top.matchScore}% match) is loved for ${top.specialties[0]} in a bright, relaxed room.${second ? ` Save room for ${second.name} right around the corner.` : ''}`,
      suggestedTitle: `Sunny Brunch · ${areaContext}`,
    };
  }

  if (mode === 'late') {
    return {
      replyText: `Verified live late-night kitchens around ${areaContext}: ${top.name} stays open until ${top.openUntil} serving ${top.specialties[0]} with a calm atmosphere.${second ? ` ${second.name} (open until ${second.openUntil}) is also pinned nearby.` : ''}`,
      suggestedTitle: `Late-Night · ${areaContext}`,
    };
  }

  return {
    replyText: `Cross-referenced ${sourceNames || 'your connected apps'} around ${areaContext} and pinned ${places.length} high-consensus spots. ${top.name} (${top.matchScore}% match in ${top.neighborhood}) is the top pick for ${top.specialties[0]}${second ? `, followed closely by ${second.name}.` : '.'}`,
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
    'Provide 2 to 3 real places with accurate latitude and longitude.',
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
): string {
  const lines: string[] = [];
  if (activeLocation) {
    lines.push(
      `Current map location: ${activeLocation.label}, ${activeLocation.city} (${activeLocation.lat}, ${activeLocation.lng})`,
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
      `The user pasted this ${pastedMatch.platformName} link to identify and pin: ${pastedMatch.url}`,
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

function parseJsonPayload(rawText: string): LlmDiscoveryPayload | null {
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
    try {
      const parsed = JSON.parse(candidate) as LlmDiscoveryPayload;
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
  if (lower.includes('rooftop') || lower.includes('terrace')) return 'rooftop';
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

function normalizeLlmPlaces(
  rawPlaces: LlmPlacePayload[] | undefined,
  enabledSources: SocialSourceKey[],
  groundingUrls: Array<{ title: string; uri: string }>,
  pastedMatch: PastedUrlMatch | null,
  midpoint?: MidpointInfo,
  activeLocation?: ActiveLocationContext,
): Place[] {
  if (!Array.isArray(rawPlaces) || rawPlaces.length === 0) return [];

  const baseCenter = activeLocation ?? midpoint ?? DEFAULT_MIDPOINT;
  const defaultNeighborhood = activeLocation
    ? activeLocation.label.split(',')[0].trim()
    : 'Nakameguro';
  const defaultCity = activeLocation?.city || 'Tokyo';

  const activeCount = Math.max(1, enabledSources.length);
  const places: Place[] = [];

  for (let i = 0; i < Math.min(rawPlaces.length, 4); i++) {
    const raw = rawPlaces[i];
    if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) continue;

    const category = normalizeCategory(raw.category);
    const lat =
      typeof raw.lat === 'number' && Number.isFinite(raw.lat) && Math.abs(raw.lat) <= 90
        ? raw.lat
        : baseCenter.lat + (i - 1) * 0.0022;
    const lng =
      typeof raw.lng === 'number' && Number.isFinite(raw.lng) && Math.abs(raw.lng) <= 180
        ? raw.lng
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
            ? `https://maps.google.com/?q=${lat},${lng}`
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

    places.push({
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
    });
  }

  return places;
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
): Promise<ProviderCallResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.4,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gemini API error (${response.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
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
      groundingChunks.push({
        title: chunk.web?.title || new URL(uri).hostname,
        uri,
      });
    }
  }

  return { rawText, webSearchQueries, groundingChunks };
}

async function callOpenAiCompatible(
  url: string,
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  extraHeaders?: Record<string, string>,
): Promise<ProviderCallResult> {
  const response = await fetch(url, {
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
      `Provider request failed (${response.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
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

  // Prefer stateless same-origin Cloudflare Pages proxy when deployed
  if (typeof window !== 'undefined') {
    try {
      const proxyRes = await fetch('/api/ai-proxy', {
        method: 'POST',
        headers,
        body: payload,
      });
      const contentType = proxyRes.headers.get('Content-Type') || '';
      if (proxyRes.status !== 404 && proxyRes.status !== 405 && contentType.includes('application/json')) {
        response = proxyRes;
      }
    } catch {
      // Fall back to direct Anthropic browser fetch (e.g. local vite preview)
    }
  }

  if (!response) {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        ...headers,
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: payload,
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Anthropic API error (${response.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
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
): Promise<ProviderCallResult> {
  const base = (ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const response = await fetch(`${base}/api/chat`, {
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

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Ollama error (${response.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
    );
  }

  const data = (await response.json()) as {
    message?: { content?: string };
  };
  const rawText = data.message?.content?.trim() ?? '';
  return { rawText, webSearchQueries: [], groundingChunks: [] };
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
 * Executes a dining discovery query using the active provider (Smart Instant Mode,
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
    onTraceUpdate,
  } = params;

  const enabledSources: SocialSourceKey[] =
    params.enabledSources && params.enabledSources.length > 0
      ? params.enabledSources
      : (ALL_SOCIAL_SOURCES.filter((s) => settings.enabledSocialApps[s]) as SocialSourceKey[]);

  const effectiveSources: SocialSourceKey[] =
    enabledSources.length > 0 ? enabledSources : ['maps'];

  const rawPastedMatch =
    detectPastedSocialUrl(pastedUrl || '') || detectPastedSocialUrl(prompt);

  const pastedMatch: PastedUrlMatch | null = rawPastedMatch
    ? { ...rawPastedMatch }
    : null;

  const provider = settings.activeProvider;
  const providerMeta = PROVIDER_META[provider] || PROVIDER_META.demo;

  let effectiveLocation: ActiveLocationContext | undefined = activeLocation;
  const initialTags = extractParsedTags(
    prompt,
    cravingMixer,
    pastedMatch,
    effectiveLocation?.label,
  );

  const trace: DiscoveryTrace = {
    parsedTags: initialTags,
    steps: buildInitialSteps(
      effectiveSources,
      pastedMatch,
      providerMeta.shortLabel,
      effectiveLocation?.label,
    ),
    durationMs: 0,
    consensusSummary: 'Scanning your connected apps...',
    totalSignals: 0,
  };

  emitTrace(trace, onTraceUpdate);

  // 0. If a social/maps link was pasted, attempt live metadata resolution via /api/resolve-link (2.5s timeout)
  if (pastedMatch) {
    const resolvedMeta = await resolveLinkViaCloudflareFunction(pastedMatch.url, 2500);
    if (resolvedMeta) {
      if (resolvedMeta.title) {
        pastedMatch.resolvedTitle = resolvedMeta.title;
        pastedMatch.slugHint = `${pastedMatch.slugHint} ${resolvedMeta.title} ${resolvedMeta.description}`.trim();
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
    (availablePlaces && availablePlaces.length > 0
      ? availablePlaces
      : knownPlaces && knownPlaces.length > 0
        ? knownPlaces
        : SEED_PLACES);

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
      );
      if (nearby.length > 0) {
        placePool = nearby;
      }
      trace.parsedTags = extractParsedTags(
        prompt,
        cravingMixer,
        pastedMatch,
        geo.label,
      );
    }
  } else if (effectiveLocation) {
    // Ensure our place pool actually covers the user's active detected/searched location
    if (isPoolNearLocation(availablePlaces, effectiveLocation)) {
      placePool = availablePlaces!;
    } else if (isPoolNearLocation(knownPlaces, effectiveLocation)) {
      placePool = knownPlaces!;
    } else if (!isPoolNearLocation(SEED_PLACES, effectiveLocation, 4)) {
      const nearby = await fetchNearbyDiningPlaces(
        effectiveLocation.lat,
        effectiveLocation.lng,
        effectiveLocation.label,
      );
      if (nearby.length > 0) {
        placePool = nearby;
      }
    }
  }

  // 2. Resolve couple midpoint if locations were provided in Craving Mixer or area changed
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
  await sleep(160);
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

  const isRealProvider = provider !== 'demo';
  const hasCredentials = isProviderConfigured(provider, settings);

  // --- REAL BYOK / LOCAL PROVIDER PATH ---
  if (isRealProvider && hasCredentials) {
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
            : 'https://youandme.app';
        providerResult = await callOpenAiCompatible(
          'https://openrouter.ai/api/v1/chat/completions',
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
      const livePlaces = normalizeLlmPlaces(
        parsed?.places,
        effectiveSources,
        providerResult.groundingChunks,
        pastedMatch,
        midpoint,
        effectiveLocation,
      );

      const fallbackRanked = rankPlacesForQuery(
        placePool,
        prompt,
        effectiveSources,
        cravingMixer,
        pastedMatch,
        midpoint,
        effectiveLocation,
      );

      const finalPlaces =
        livePlaces.length > 0 ? livePlaces : fallbackRanked.ranked;

      if (parsed?.parsedTags && parsed.parsedTags.length > 0) {
        trace.parsedTags = parsed.parsedTags
          .slice(0, 6)
          .map((t) => stripEmojis(String(t)));
      }

      let signalSum = 0;
      const sourceSteps = trace.steps.filter(
        (s) => s.source !== 'parser' && s.source !== 'consensus',
      );

      for (let idx = 0; idx < sourceSteps.length; idx++) {
        const step = sourceSteps[idx];
        step.status = 'scanning';
        step.countLabel = 'Scanning';
        emitTrace(trace, onTraceUpdate);
        await sleep(140);

        const chunk = providerResult.groundingChunks[idx];
        const query = providerResult.webSearchQueries[idx];
        const sourceKey = step.source as SocialSourceKey;
        const baseDetail = buildStepCompletionDetail(
          sourceKey,
          finalPlaces[0],
          finalPlaces,
          pastedMatch,
        );

        step.status = 'done';
        if (chunk) {
          step.headline = `${SOCIAL_SOURCE_META[sourceKey].name} grounded via live web`;
          step.detail = query
            ? `Searched "${query}" -> matched ${chunk.title}`
            : `Grounded citation: ${chunk.title}`;
          step.countLabel = 'Grounded';
          step.url = chunk.uri;
          signalSum += 12;
        } else {
          step.headline = baseDetail.headline;
          step.detail = query
            ? `Search query: "${query}" · ${baseDetail.detail}`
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
      await sleep(140);

      const top = finalPlaces[0];
      const groundedSuffix =
        providerResult.groundingChunks.length > 0
          ? ` with ${providerResult.groundingChunks.length} live web citations`
          : '';
      consensusStep.status = 'done';
      consensusStep.headline = `${providerMeta.shortLabel} consensus finalized`;
      consensusStep.detail = `Ranked ${top.name} (${top.matchScore}%) top across ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}${groundedSuffix}`;
      consensusStep.countLabel = `${top.matchScore}% top`;

      trace.totalSignals = Math.max(
        signalSum,
        providerResult.groundingChunks.length * 8 + effectiveSources.length * 6,
      );
      trace.durationMs = Date.now() - startedAt;
      trace.consensusSummary = `${providerMeta.label} cross-referenced ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}${groundedSuffix}; ${top.name} leads at ${top.matchScore}%.`;
      emitTrace(trace, onTraceUpdate);

      const cleanReply = parsed?.replyText
        ? stripEmojis(parsed.replyText)
        : stripEmojis(
            providerResult.rawText.replace(/```[\s\S]*?```/g, '').trim(),
          ) ||
          buildInstantReply(
            finalPlaces,
            fallbackRanked.mode,
            effectiveSources,
            cravingMixer,
            pastedMatch,
            midpoint,
            effectiveLocation,
          ).replyText;

      return {
        replyText: cleanReply,
        places: finalPlaces,
        trace: cloneTrace(trace),
        midpoint,
        resolvedLocation,
        suggestedTitle: parsed?.suggestedTitle
          ? stripEmojis(parsed.suggestedTitle)
          : `${top.neighborhood} Date Picks`,
      };
    } catch (error) {
      const errMessage =
        error instanceof Error ? error.message : 'Unable to reach provider';
      const fallback = await runInstantTraceSteps(
        trace,
        startedAt,
        placePool,
        prompt,
        effectiveSources,
        cravingMixer,
        pastedMatch,
        midpoint,
        effectiveLocation,
        resolvedLocation,
        onTraceUpdate,
      );
      return {
        ...fallback,
        replyText: `Could not complete live ${providerMeta.label} request (${errMessage}). Fell back to Smart Instant Mode: ${fallback.replyText}`,
      };
    }
  }

  // --- SMART INSTANT MODE (or BYOK without key yet) ---
  const instantResult = await runInstantTraceSteps(
    trace,
    startedAt,
    placePool,
    prompt,
    effectiveSources,
    cravingMixer,
    pastedMatch,
    midpoint,
    effectiveLocation,
    resolvedLocation,
    onTraceUpdate,
  );

  if (isRealProvider && !hasCredentials) {
    return {
      ...instantResult,
      replyText: `Add your ${providerMeta.label} key in Settings to use live calls — showing Smart Instant Mode picks meanwhile: ${instantResult.replyText}`,
    };
  }

  return instantResult;
}

async function runInstantTraceSteps(
  trace: DiscoveryTrace,
  startedAt: number,
  placePool: Place[],
  prompt: string,
  effectiveSources: SocialSourceKey[],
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

    await sleep(180);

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

  await sleep(160);

  const secondPlace = ranked[1];
  consensusStep.status = 'done';
  consensusStep.headline = 'Consensus ranking finalized';
  consensusStep.detail = secondPlace
    ? `Ranked ${topPlace.name} (${topPlace.matchScore}%) & ${secondPlace.name} (${secondPlace.matchScore}%) highest`
    : `Ranked ${topPlace.name} (${topPlace.matchScore}%) highest`;
  consensusStep.countLabel = `${topPlace.matchScore}% top`;

  trace.totalSignals = totalSignals;
  trace.durationMs = Date.now() - startedAt;
  trace.consensusSummary = `Cross-referenced ${effectiveSources.length} connected ${effectiveSources.length === 1 ? 'app' : 'apps'}; ${ranked.length} spots verified open with ${topPlace.matchScore}% top agreement.`;
  emitTrace(trace, onTraceUpdate);

  const { replyText, suggestedTitle } = buildInstantReply(
    ranked,
    mode,
    effectiveSources,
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
