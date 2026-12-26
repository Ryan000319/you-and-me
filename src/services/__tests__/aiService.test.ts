import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, SEED_PLACES } from '../../data/seedData';
import type { AppSettings } from '../../types';
import {
  extractCravingKeyword,
  extractExplicitLocationFromPrompt,
  fetchProviderModels,
  generateAiDateTwist,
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

  it('preserves followUpQuestions and empty places array during Gemini Q&A mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        replyText:
                          'Matcha Kissa Nori is a quiet dessert house known for ceremonial whisked Uji matcha tiramisu and canal-facing booths.',
                        parsedTags: ['matcha', 'qna'],
                        places: [],
                        followUpQuestions: [
                          'What desserts are best there?',
                          'Is it quiet enough for a conversation?',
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
      }
      return new Response(JSON.stringify({ places: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const geminiSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      activeProvider: 'gemini',
      providerKeys: { gemini: 'AIzaTestFakeKey1234567890abcd' },
    };

    const result = await runDiscoveryQuery({
      prompt: 'Tell me more about Matcha Kissa Nori',
      enabledSources: ['maps', 'tiktok'],
      settings: geminiSettings,
      history: [],
      availablePlaces: SEED_PLACES,
      selectedPlace: SEED_PLACES[0],
    });

    expect(result.isError).toBeFalsy();
    expect(result.places).toEqual([]);
    expect(result.replyText).toContain('Matcha Kissa Nori');
    expect(result.followUpQuestions).toEqual([
      'What desserts are best there?',
      'Is it quiet enough for a conversation?',
    ]);
  });

  it('returns up to 5 honest spots with followUpQuestions and no fake metrics in Live Map Search', async () => {
    const apiPlaces = Array.from({ length: 6 }, (_, idx) => ({
      id: `osm-${idx + 1}`,
      name: `Ipoh Spot ${idx + 1}`,
      neighborhood: 'Ipoh Old Town',
      city: 'Ipoh',
      address: `Jalan Bandar ${idx + 1}`,
      lat: 4.5975 + idx * 0.001,
      lng: 101.0901 + idx * 0.001,
      rating: 0,
      reviewCount: 0,
      hasRealRating: false,
      priceLevel: '$$',
      walkMins: 4 + idx,
      openUntil: 'Varies',
      category: 'local',
      cuisine: 'malaysian',
      image: '',
      quote: 'Local restaurant listed on OpenStreetMap.',
      specialties: ['Malaysian cuisine'],
      vibeTags: ['Live Map'],
      matchScore: 0,
      consensusCount: 1,
      socialProofs: {
        maps: {
          label: 'Open on Google Maps',
          snippet: 'Check photos and reviews directly on Google Maps.',
          url: `https://www.google.com/maps/search/?api=1&query=Ipoh+Spot+${idx + 1}`,
        },
      },
    }));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/places')) {
        return new Response(JSON.stringify({ places: apiPlaces }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ elements: [], features: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const result = await runDiscoveryQuery({
      prompt: 'best lunch spots in Ipoh',
      enabledSources: ['maps', 'xhs', 'tiktok'],
      settings: DEFAULT_SETTINGS,
      history: [],
      availablePlaces: [],
      activeLocation: { label: 'Ipoh', city: 'Ipoh', lat: 4.5975, lng: 101.0901 },
    });

    expect(result.isError).toBeFalsy();
    expect(result.places.length).toBe(5);
    expect(result.places.every((p) => p.hasRealRating === false && p.rating === 0)).toBe(true);
    expect(result.followUpQuestions?.length).toBeGreaterThan(0);
    expect(result.trace.steps.length).toBe(3);
  });

  describe('generateAiDateTwist', () => {
    const sampleInput = {
      venueName: 'Matcha Kissa Nori',
      neighborhood: 'Nakameguro',
      category: 'matcha',
      cuisine: 'japanese;tea',
      mood: 'rainy cozy vibe',
    };

    it('returns a helpful error without calling fetch when Gemini key is absent', async () => {
      const fetchMock = vi.spyOn(globalThis, 'fetch');

      const missingRes = await generateAiDateTwist(sampleInput, DEFAULT_SETTINGS);
      expect(missingRes.ok).toBe(false);
      expect(missingRes.twist).toBeUndefined();
      expect(missingRes.error).toBe(
        'Add a free Gemini API key in Settings to generate custom AI twists.',
      );

      const blankKeyRes = await generateAiDateTwist(sampleInput, {
        ...DEFAULT_SETTINGS,
        providerKeys: { gemini: '   ' },
      });
      expect(blankKeyRes.ok).toBe(false);
      expect(blankKeyRes.error).toContain('Gemini API key');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('calls Gemini with x-goog-api-key header and returns a sanitized twist on success', async () => {
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: '> "**Order two warm bowls** and trade your first spoonful before speaking! 🍵✨"',
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        providerKeys: { gemini: 'AIzaTestFakeKey1234567890abcd' },
        providerModels: {
          ...DEFAULT_SETTINGS.providerModels,
          gemini: 'gemini-3.5-flash-lite',
        },
      };

      const res = await generateAiDateTwist(sampleInput, settings);

      expect(res.ok).toBe(true);
      expect(res.error).toBeUndefined();
      expect(res.twist).toBe(
        'Order two warm bowls and trade your first spoonful before speaking!',
      );
      expect(res.twist && /\p{Extended_Pictographic}/u.test(res.twist)).toBe(false);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(String(url)).toContain(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      );
      expect(String(url)).not.toContain('AIzaTestFakeKey');
      const headers = (init as RequestInit)?.headers as Record<string, string>;
      expect(headers['x-goog-api-key']).toBe('AIzaTestFakeKey1234567890abcd');
      const reqBody = String((init as RequestInit)?.body || '');
      expect(reqBody).toContain('Matcha Kissa Nori');
      expect(reqBody).toContain('Nakameguro');
      expect(reqBody).toContain('japanese;tea');
      expect(reqBody).toContain('rainy cozy vibe');
    });

    it('supports AQ. keys, falls back to gemini-3.5-flash-lite on 404, and trims long twists to 200 chars', async () => {
      const longText = `"${'Share one pastry and rate the crunch out of ten together. '.repeat(6)}"`;
      const fetchMock = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ error: { message: 'models/gemini-2.5-flash is not found' } }),
            { status: 404, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: longText }] } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        providerKeys: { gemini: 'AQ.FakeAuthKey9876543210' },
        providerModels: {
          ...DEFAULT_SETTINGS.providerModels,
          gemini: 'gemini-2.5-flash',
        },
      };

      const res = await generateAiDateTwist(sampleInput, settings);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[0][0])).toContain('gemini-2.5-flash:generateContent');
      expect(String(fetchMock.mock.calls[1][0])).toContain(
        'gemini-3.5-flash-lite:generateContent',
      );
      const secondHeaders = (fetchMock.mock.calls[1][1] as RequestInit)?.headers as Record<
        string,
        string
      >;
      expect(secondHeaders['x-goog-api-key']).toBe('AQ.FakeAuthKey9876543210');

      expect(res.ok).toBe(true);
      expect(res.twist).toBeDefined();
      expect(res.twist!.length).toBeLessThanOrEqual(200);
      expect(res.twist!.startsWith('"')).toBe(false);
    });

    it('handles HTTP errors and network failures cleanly without throwing', async () => {
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: { message: 'API key invalid' } }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
        )
        .mockRejectedValueOnce(new Error('Network offline'));

      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        providerKeys: { gemini: 'AIzaInvalidKey12345' },
      };

      const httpErr = await generateAiDateTwist(sampleInput, settings);
      expect(httpErr.ok).toBe(false);
      expect(httpErr.twist).toBeUndefined();
      expect(httpErr.error).toContain('401');

      const netErr = await generateAiDateTwist(sampleInput, settings);
      expect(netErr.ok).toBe(false);
      expect(netErr.twist).toBeUndefined();
      expect(netErr.error).toContain('Network offline');
    });
  });
});
