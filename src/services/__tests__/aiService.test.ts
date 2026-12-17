import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, SEED_PLACES } from '../../data/seedData';
import type { AppSettings } from '../../types';
import {
  extractCravingKeyword,
  extractExplicitLocationFromPrompt,
  fetchProviderModels,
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

  it('sends AQ. Auth key in x-goog-api-key header and falls back to gemini-3.5-flash-lite on 404', async () => {
    let geminiAttempt = 0;
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (!url.includes('generativelanguage.googleapis.com')) {
          return new Response(JSON.stringify({ elements: [], features: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        geminiAttempt += 1;
        if (geminiAttempt === 1) {
          return new Response(
            JSON.stringify({ error: { message: 'models/gemini-2.5-flash is no longer available' } }),
            { status: 404, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        replyText: 'Try Kopi One for pour-over coffee.',
                        suggestedTitle: 'Coffee Date',
                        parsedTags: ['coffee'],
                        places: [
                          {
                            name: 'Kopi One',
                            neighborhood: 'Bangsar',
                            city: 'Kuala Lumpur',
                            address: 'Jalan Telawi, Bangsar',
                            lat: 3.13,
                            lng: 101.67,
                            category: 'matcha',
                            quote: 'Warm roastery tables.',
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

    const geminiSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      activeProvider: 'gemini',
      providerKeys: { gemini: 'AQ.FakeTestKey1234567890abcdef' },
      providerModels: { ...DEFAULT_SETTINGS.providerModels, gemini: 'gemini-2.5-flash' },
    };

    const result = await runDiscoveryQuery({
      prompt: 'coffee spots',
      enabledSources: ['maps'],
      settings: geminiSettings,
      history: [],
      availablePlaces: SEED_PLACES,
    });

    const geminiCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('generativelanguage.googleapis.com'),
    );
    expect(geminiCalls).toHaveLength(2);
    const firstCallInit = geminiCalls[0]?.[1] as RequestInit | undefined;
    const firstHeaders = firstCallInit?.headers as Record<string, string> | undefined;
    expect(firstHeaders?.['x-goog-api-key']).toBe('AQ.FakeTestKey1234567890abcdef');
    expect(String(geminiCalls[0]?.[0])).not.toContain('AQ.FakeTestKey');
    expect(String(geminiCalls[1]?.[0])).toContain('gemini-3.5-flash-lite');
    expect(result.isError).toBeFalsy();
    expect(result.places[0].name).toBe('Kopi One');
    expect(result.replyText).toContain('Kopi One');
  });

  it('surfaces actionable openrouter/free guidance on HTTP 402 credits error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Insufficient credits' } }), {
        status: 402,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const openRouterSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      activeProvider: 'openrouter',
      providerKeys: { openrouter: 'sk-or-v1-test123' },
      providerModels: { ...DEFAULT_SETTINGS.providerModels, openrouter: 'openai/gpt-4o-mini' },
    };

    const result = await runDiscoveryQuery({
      prompt: 'ramen',
      enabledSources: ['maps'],
      settings: openRouterSettings,
      history: [],
      availablePlaces: SEED_PLACES,
    });

    expect(result.isError).toBe(true);
    expect(result.replyText).toContain('402');
    expect(result.replyText).toContain('openrouter/free');
  });

  it('fetches live model lists cleanly for Gemini and Ollama', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            models: [
              { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-2.5-flash-image', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-nano-banana-3', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            models: [{ name: 'qwen2.5:14b' }, { name: 'llama3.2:latest' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const geminiList = await fetchProviderModels('gemini', {
      ...DEFAULT_SETTINGS,
      providerKeys: { gemini: 'AQ.FakeTestKey1234567890abcdef' },
    });
    expect(geminiList.ok).toBe(true);
    expect(geminiList.models).toContain('gemini-3.5-flash-lite');
    expect(geminiList.models).toContain('gemini-3.8-flash');
    expect(geminiList.models).not.toContain('gemini-2.5-flash');
    expect(geminiList.models).not.toContain('gemini-2.5-flash-image');
    expect(geminiList.models).not.toContain('gemini-nano-banana-3');
    expect(geminiList.models).not.toContain('text-embedding-004');

    const ollamaList = await fetchProviderModels('ollama', DEFAULT_SETTINGS);
    expect(ollamaList.ok).toBe(true);
    expect(ollamaList.models[0]).toBe('qwen2.5:14b');
  });
});
