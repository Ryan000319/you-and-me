import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, SEED_PLACES } from '../../data/seedData';
import type { AppSettings } from '../../types';
import {
  extractCravingKeyword,
  extractExplicitLocationFromPrompt,
  parseJsonPayload,
  PROVIDER_META,
  resetRecentRecommendations,
  runDiscoveryQuery,
  testProviderConnection,
} from '../aiService';

describe('aiService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetRecentRecommendations();
  });

  it('labels demo mode honestly as Live Map Search', () => {
    expect(PROVIDER_META.demo.label).toBe('Live Map Search');
    expect(PROVIDER_META.demo.shortLabel).toBe('Live Search');
  });

  it('extracts explicit city or area names while ignoring non-location phrases', () => {
    expect(extractExplicitLocationFromPrompt('cozy coffee in Kuala Lumpur')).toBe(
      'Kuala Lumpur',
    );
    expect(extractExplicitLocationFromPrompt('romantic dinner near Singapore')).toBe(
      'Singapore',
    );
    expect(extractExplicitLocationFromPrompt('best ramen around Shibuya under $25')).toBe(
      'Shibuya',
    );
    expect(extractExplicitLocationFromPrompt('ramen in 10 minutes')).toBeNull();
    expect(extractExplicitLocationFromPrompt('dinner in a cozy booth')).toBeNull();
  });

  it('extracts diverse food craving keywords cleanly', () => {
    expect(extractCravingKeyword('Best smashburger nearby')).toBe('burger');
    expect(extractCravingKeyword('cozy dim sum date')).toBe('dim sum');
    expect(extractCravingKeyword('nasi lemak near KLCC')).toBe('nasi lemak');
    expect(extractCravingKeyword('iced latte and coffee')).toBe('coffee');
    expect(extractCravingKeyword('handmade pasta tonight')).toBe('pasta');
  });

  it('parses fenced JSON payloads with trailing commas robustly', () => {
    const raw = [
      'Here are your spots:',
      '```json',
      '{',
      '  "replyText": "Try Kopi House for espresso.",',
      '  "parsedTags": ["coffee", "cozy",],',
      '  "places": [],',
      '}',
      '```',
    ].join('\n');
    const parsed = parseJsonPayload(raw);
    expect(parsed?.replyText).toBe('Try Kopi House for espresso.');
    expect(parsed?.parsedTags).toEqual(['coffee', 'cozy']);
  });

  it('respects excludePlaceIds so consecutive queries do not repeat the same spots', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const first = await runDiscoveryQuery({
      prompt: 'cozy dinner nearby',
      enabledSources: ['maps', 'xhs'],
      settings: DEFAULT_SETTINGS,
      history: [],
      availablePlaces: SEED_PLACES,
    });

    expect(first.isError).toBeFalsy();
    expect(first.places.length).toBeGreaterThanOrEqual(2);
    const firstIds = first.places.map((p) => p.id);

    const second = await runDiscoveryQuery({
      prompt: 'show me something else different',
      enabledSources: ['maps', 'xhs'],
      settings: DEFAULT_SETTINGS,
      history: [],
      availablePlaces: SEED_PLACES,
      excludePlaceIds: firstIds,
    });

    expect(second.isError).toBeFalsy();
    expect(second.places.length).toBeGreaterThanOrEqual(2);
    expect(second.places.every((p) => !firstIds.includes(p.id))).toBe(true);
  });

  it('surfaces real AI provider HTTP errors cleanly instead of silently dumping fake spots', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'API key not valid' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const geminiSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      activeProvider: 'gemini',
      providerKeys: { gemini: 'AIzaInvalidKey12345' },
    };

    const result = await runDiscoveryQuery({
      prompt: 'best coffee in Kuala Lumpur',
      enabledSources: ['maps'],
      settings: geminiSettings,
      history: [],
      availablePlaces: SEED_PLACES,
    });

    expect(result.isError).toBe(true);
    expect(result.places).toEqual([]);
    expect(result.replyText).toContain('401');
  });

  it('tests provider connections cleanly without throwing', async () => {
    const demoCheck = await testProviderConnection('demo', DEFAULT_SETTINGS);
    expect(demoCheck.ok).toBe(true);

    const missingKeyCheck = await testProviderConnection('gemini', DEFAULT_SETTINGS);
    expect(missingKeyCheck.ok).toBe(false);
    expect(missingKeyCheck.message).toContain('API key');
  });
});
