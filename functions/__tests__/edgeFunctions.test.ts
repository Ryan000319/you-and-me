import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as middlewareOnRequest, resolveAbsoluteImageUrl } from '../_middleware';
import {
  onRequestOptions as aiProxyOptions,
  onRequestPost as aiProxyPost,
} from '../api/ai-proxy';
import {
  onRequestGet as geocodeGet,
  onRequestOptions as geocodeOptions,
} from '../api/geocode';
import {
  onRequestGet as myLocationGet,
  onRequestOptions as myLocationOptions,
} from '../api/my-location';
import {
  onRequestGet as placePhotoGet,
  onRequestOptions as placePhotoOptions,
} from '../api/place-photo';
import {
  onRequestGet as placesGet,
  onRequestOptions as placesOptions,
} from '../api/places';
import {
  onRequestOptions as resolveLinkOptions,
  onRequestPost as resolveLinkPost,
} from '../api/resolve-link';

function encodeBase64Url(payload: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('Edge Functions Security & Behavior', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('CORS origin validation', () => {
    it('rejects untrusted origins with 403 on ai-proxy POST and OPTIONS', async () => {
      const postRes = await aiProxyPost({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'POST',
          headers: {
            Origin: 'https://evil.example',
            'x-api-key': 'sk-test',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model: 'claude-3-5-haiku-latest' }),
        }),
      });
      expect(postRes.status).toBe(403);
      expect(postRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(postRes.headers.get('Vary')).toBe('Origin');

      const optRes = await aiProxyOptions({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'OPTIONS',
          headers: { Origin: 'https://evil-you-and-me.pages.dev' },
        }),
      });
      expect(optRes.status).toBe(403);
      expect(optRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(optRes.headers.get('Vary')).toBe('Origin');
    });

    it('rejects untrusted origins with 403 on resolve-link POST and OPTIONS', async () => {
      const postRes = await resolveLinkPost({
        request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
          method: 'POST',
          headers: {
            Origin: 'https://attacker.test',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: 'https://maps.app.goo.gl/abc' }),
        }),
      });
      expect(postRes.status).toBe(403);
      expect(postRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(postRes.headers.get('Vary')).toBe('Origin');

      const optRes = await resolveLinkOptions({
        request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
          method: 'OPTIONS',
          headers: { Origin: 'https://attacker.test' },
        }),
      });
      expect(optRes.status).toBe(403);
      expect(optRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(optRes.headers.get('Vary')).toBe('Origin');
    });

    it('accepts all allowed origins and echoes Access-Control-Allow-Origin with Vary: Origin', async () => {
      const allowedOrigins = [
        'https://you-and-me.pages.dev',
        'https://you-and-me-6yk.pages.dev',
        'https://pr-42.you-and-me.pages.dev',
        'https://youandme.app',
        'http://localhost:5173',
        'http://127.0.0.1:8788',
      ];

      for (const origin of allowedOrigins) {
        const aiOpt = await aiProxyOptions({
          request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
            method: 'OPTIONS',
            headers: { Origin: origin },
          }),
        });
        expect(aiOpt.status).toBe(204);
        expect(aiOpt.headers.get('Access-Control-Allow-Origin')).toBe(origin);
        expect(aiOpt.headers.get('Vary')).toBe('Origin');

        const linkOpt = await resolveLinkOptions({
          request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
            method: 'OPTIONS',
            headers: { Origin: origin },
          }),
        });
        expect(linkOpt.status).toBe(204);
        expect(linkOpt.headers.get('Access-Control-Allow-Origin')).toBe(origin);
        expect(linkOpt.headers.get('Vary')).toBe('Origin');
      }

      // Same-origin check for custom preview domain
      const sameOriginOpt = await placePhotoOptions({
        request: new Request('https://custom-host.example/api/place-photo', {
          method: 'OPTIONS',
          headers: { Origin: 'https://custom-host.example' },
        }),
      });
      expect(sameOriginOpt.status).toBe(204);
      expect(sameOriginOpt.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://custom-host.example',
      );
      expect(sameOriginOpt.headers.get('Vary')).toBe('Origin');
    });

    it('enforces CORS on GET endpoints (places, geocode, my-location, place-photo)', async () => {
      const endpoints = [
        { opt: placesOptions, url: 'https://you-and-me.pages.dev/api/places' },
        { opt: geocodeOptions, url: 'https://you-and-me.pages.dev/api/geocode' },
        { opt: myLocationOptions, url: 'https://you-and-me.pages.dev/api/my-location' },
        { opt: placePhotoOptions, url: 'https://you-and-me.pages.dev/api/place-photo' },
      ];

      for (const ep of endpoints) {
        const badOpt = await ep.opt({
          request: new Request(ep.url, {
            method: 'OPTIONS',
            headers: { Origin: 'https://evil.example' },
          }),
        });
        expect(badOpt.status).toBe(403);
        expect(badOpt.headers.get('Access-Control-Allow-Origin')).toBeNull();
        expect(badOpt.headers.get('Vary')).toBe('Origin');
      }

      const myLocUntrusted = await myLocationGet({
        request: new Request('https://you-and-me.pages.dev/api/my-location', {
          headers: { Origin: 'https://evil.example' },
        }),
      });
      expect(myLocUntrusted.headers.get('Access-Control-Allow-Origin')).toBeNull();
      expect(myLocUntrusted.headers.get('Vary')).toBe('Origin');

      const geoAllowed = await geocodeGet({
        request: new Request('https://you-and-me.pages.dev/api/geocode', {
          headers: { Origin: 'https://you-and-me.pages.dev' },
        }),
      });
      expect(geoAllowed.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://you-and-me.pages.dev',
      );
      expect(geoAllowed.headers.get('Vary')).toBe('Origin');
    });
  });

  describe('ai-proxy hardening', () => {
    it('returns 413 Payload Too Large when Content-Length exceeds 128 KB', async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const res = await aiProxyPost({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'x-api-key': 'sk-ant-test',
            'Content-Length': '131073',
          },
          body: '{}',
        }),
      });

      expect(res.status).toBe(413);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('returns 413 Payload Too Large when actual body exceeds 128 KB without Content-Length', async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const oversizedBody = 'a'.repeat(131_073);
      const res = await aiProxyPost({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'x-api-key': 'sk-ant-test',
            'Content-Type': 'application/json',
          },
          body: oversizedBody,
        }),
      });

      expect(res.status).toBe(413);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('returns 504 on upstream timeout and forwards valid payloads within limit', async () => {
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

      const timeoutRes = await aiProxyPost({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'x-api-key': 'sk-ant-test',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model: 'claude-3-5-haiku-latest' }),
        }),
      });
      expect(timeoutRes.status).toBe(504);

      const okFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 'msg_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      vi.stubGlobal('fetch', okFetch);

      const okRes = await aiProxyPost({
        request: new Request('https://you-and-me.pages.dev/api/ai-proxy', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'x-api-key': 'sk-ant-test',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model: 'claude-3-5-haiku-latest' }),
        }),
      });
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://you-and-me.pages.dev',
      );
      expect(okFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('resolve-link redirect SSRF protection', () => {
    it('aborts immediately when a redirect points to AWS/cloud metadata IP 169.254.169.254', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const res = await resolveLinkPost({
        request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: 'https://maps.app.goo.gl/short123' }),
        }),
      });

      expect(res.status).toBe(403);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('https://maps.app.goo.gl/short123');
      expect(fetchMock.mock.calls[0][1]?.redirect).toBe('manual');
    });

    it('aborts immediately when a redirect points to an untrusted external host https://evil.example', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { Location: 'https://evil.example/phish' },
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const res = await resolveLinkPost({
        request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: 'https://maps.app.goo.gl/short456' }),
        }),
      });

      expect(res.status).toBe(403);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('https://maps.app.goo.gl/short456');
    });

    it('follows allowed redirects and sanitizes unsafe og:image and canonicalUrl', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, {
            status: 302,
            headers: { Location: 'https://www.google.com/maps/place/Matcha+House' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            `<html><head>
              <meta property="og:title" content="Matcha House" />
              <meta property="og:image" content="https://127.0.0.1/internal.png" />
              <meta property="og:url" content="https://evil.example/spoof" />
            </head></html>`,
            {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            },
          ),
        );
      vi.stubGlobal('fetch', fetchMock);

      const res = await resolveLinkPost({
        request: new Request('https://you-and-me.pages.dev/api/resolve-link', {
          method: 'POST',
          headers: {
            Origin: 'https://you-and-me.pages.dev',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: 'https://maps.app.goo.gl/valid' }),
        }),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        title: string;
        image: string;
        canonicalUrl: string;
      };
      expect(data.title).toBe('Matcha House');
      expect(data.image).toBe('');
      expect(data.canonicalUrl).toBe(
        'https://www.google.com/maps/place/Matcha+House',
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('place-photo redirect SSRF protection', () => {
    it('aborts when website redirects to https://127.0.0.1/ and never fetches loopback', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://127.0.0.1/secret' },
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const res = await placePhotoGet({
        request: new Request(
          'https://you-and-me.pages.dev/api/place-photo?website=https%3A%2F%2Fvenue.example%2F',
          { headers: { Origin: 'https://you-and-me.pages.dev' } },
        ),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as { photoUrl: string | null; source: string };
      expect(data.photoUrl).toBeNull();
      expect(data.source).toBe('aerial');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe('https://venue.example/');
      expect(fetchMock.mock.calls[0][1]?.redirect).toBe('manual');
    });

    it('aborts when website redirects to http://localhost/ and never fetches localhost', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: 'http://localhost/admin' },
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const res = await placePhotoGet({
        request: new Request(
          'https://you-and-me.pages.dev/api/place-photo?website=https%3A%2F%2Fvenue.example%2F',
        ),
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as { photoUrl: string | null; source: string };
      expect(data.photoUrl).toBeNull();
      expect(data.source).toBe('aerial');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('rejects credentials, non-443 ports, IP literals, and .internal URLs without fetching', async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const unsafeUrls = [
        'https://user:pass@venue.example/',
        'https://venue.example:8443/',
        'https://10.0.0.1/',
        'https://[::1]/',
        'https://metadata.google.internal/',
        'https://printer.local/',
      ];

      for (const unsafe of unsafeUrls) {
        const res = await placePhotoGet({
          request: new Request(
            `https://you-and-me.pages.dev/api/place-photo?website=${encodeURIComponent(unsafe)}`,
          ),
        });
        const data = (await res.json()) as { photoUrl: string | null; source: string };
        expect(data.photoUrl).toBeNull();
        expect(data.source).toBe('aerial');
      }

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('places OSM fan-out guard', () => {
    it('fires at most 1 Nominatim query even when fallback sweep triggers', async () => {
      const calledUrls: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((input: string | URL) => {
          const urlStr = String(input);
          calledUrls.push(urlStr);
          if (urlStr.includes('nominatim.openstreetmap.org')) {
            return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
          }
          if (urlStr.includes('photon.komoot.io')) {
            return Promise.resolve(
              new Response(JSON.stringify({ features: [] }), { status: 200 }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify({ elements: [] }), { status: 200 }),
          );
        }),
      );

      const res = await placesGet({
        request: new Request(
          'https://you-and-me.pages.dev/api/places?lat=3.139&lng=101.6869&q=matcha&area=Kuala+Lumpur',
          { headers: { Origin: 'https://you-and-me.pages.dev' } },
        ),
      });

      expect(res.status).toBe(200);
      const nominatimCalls = calledUrls.filter((u) =>
        u.includes('nominatim.openstreetmap.org'),
      );
      const photonCalls = calledUrls.filter((u) => u.includes('photon.komoot.io'));
      expect(nominatimCalls.length).toBe(1);
      expect(photonCalls.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('_middleware hardening', () => {
    it('skips decoding oversized invite tokens (> 4096 chars)', async () => {
      const rewriterSpy = vi.fn();
      vi.stubGlobal('HTMLRewriter', rewriterSpy);

      const oversizedToken = 'A'.repeat(4097);
      const upstreamResponse = new Response('<html><title>You & Me</title></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });

      const res = await middlewareOnRequest({
        request: new Request(
          `https://you-and-me.pages.dev/?invite=${oversizedToken}`,
        ),
        next: async () => upstreamResponse,
      });

      expect(res).toBe(upstreamResponse);
      expect(rewriterSpy).not.toHaveBeenCalled();
    });

    it('rejects unsafe payload.image URLs and allows safe /images/ and public https URLs', async () => {
      const origin = 'https://you-and-me.pages.dev';
      const fallback = `${origin}/images/brand-emblem.png`;

      const unsafeImages = [
        '/images/../secret.png',
        '/images//evil.png',
        '/images/%2e%2e/secret.png',
        '/api/place-photo?website=https://evil.example',
        '//evil.example/a.png',
        'http://cdn.example.com/a.png',
        'https://127.0.0.1/a.png',
        'https://169.254.169.254/latest/meta-data/',
        'https://localhost/a.png',
        'https://metadata.google.internal/a.png',
        'https://service.local/a.png',
        'https://user:pass@cdn.example.com/a.png',
        'https://cdn.example.com:8443/a.png',
        `https://cdn.example.com/${'a'.repeat(500)}.png`,
      ];

      for (const bad of unsafeImages) {
        expect(resolveAbsoluteImageUrl(origin, bad)).toBe(fallback);
      }

      expect(resolveAbsoluteImageUrl(origin, '/images/matcha-card.png')).toBe(
        `${origin}/images/matcha-card.png`,
      );
      expect(
        resolveAbsoluteImageUrl(origin, 'https://images.example.com/venue/1.jpg'),
      ).toBe('https://images.example.com/venue/1.jpg');

      // End-to-end middleware check verifying unsafe payload.image falls back in og:image
      const setAttributes: Record<string, string> = {};
      class MockHTMLRewriter {
        private handlers = new Map<
          string,
          { element: (el: { setInnerContent: (c: string) => void; setAttribute: (k: string, v: string) => void }) => void }
        >();
        on(
          selector: string,
          handler: { element: (el: { setInnerContent: (c: string) => void; setAttribute: (k: string, v: string) => void }) => void },
        ) {
          this.handlers.set(selector, handler);
          return this;
        }
        transform(response: Response) {
          for (const [selector, handler] of this.handlers.entries()) {
            handler.element({
              setInnerContent: (content: string) => {
                setAttributes[selector] = content;
              },
              setAttribute: (_name: string, value: string) => {
                setAttributes[selector] = value;
              },
            });
          }
          return response;
        }
      }
      vi.stubGlobal('HTMLRewriter', MockHTMLRewriter);

      const token = encodeBase64Url({
        venueName: 'Matcha Spot',
        hostName: 'Alex',
        image: 'https://127.0.0.1/private.png',
      });

      await middlewareOnRequest({
        request: new Request(`${origin}/?invite=${token}`),
        next: async () =>
          new Response('<html></html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }),
      });

      expect(setAttributes['meta[property="og:image"]']).toBe(fallback);
      expect(setAttributes['meta[property="og:title"]']).toBe(
        'Alex invited you to Matcha Spot',
      );
    });
  });
});
