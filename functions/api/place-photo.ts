interface PagesContext {
  request: Request;
}

type PhotoSource = 'osm' | 'wikimedia' | 'website' | 'aerial';

const USER_AGENT = 'YouAndMeApp/1.0 (+https://you-and-me.pages.dev)';
const MAX_REDIRECT_HOPS = 3;
const MAX_URL_LENGTH = 2048;

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://you-and-me.pages.dev',
  'https://you-and-me-6yk.pages.dev',
  'https://youandme.app',
]);

function isAllowedOrigin(origin: string, requestUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.origin !== origin || parsed.username || parsed.password) {
    return false;
  }
  try {
    if (parsed.origin === new URL(requestUrl).origin) {
      return true;
    }
  } catch {
    // Ignore malformed request URL
  }
  if (STATIC_ALLOWED_ORIGINS.has(parsed.origin)) {
    return true;
  }
  if (
    parsed.protocol === 'https:' &&
    !parsed.port &&
    /^[a-z0-9-]+(\.[a-z0-9-]+)*\.you-and-me\.pages\.dev$/i.test(parsed.hostname)
  ) {
    return true;
  }
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }
  return false;
}

function buildCorsHeaders(request: Request): {
  headers: Record<string, string>;
  originAllowed: boolean;
} {
  const origin = request.headers.get('Origin')?.trim() || '';
  const base: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (!origin) {
    return { headers: base, originAllowed: true };
  }
  if (isAllowedOrigin(origin, request.url)) {
    return {
      headers: {
        ...base,
        'Access-Control-Allow-Origin': origin,
      },
      originAllowed: true,
    };
  }
  return { headers: { Vary: 'Origin' }, originAllowed: false };
}

function jsonResponse(
  body: unknown,
  corsHeaders: Record<string, string>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? 'public, max-age=86400' : 'no-store',
      ...corsHeaders,
    },
  });
}

function isSafePublicHttpsUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;

    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (
      !host ||
      !host.includes('.') ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.arpa') ||
      /^(\d{1,3}\.){3}\d{1,3}$/.test(host) ||
      host.includes(':') ||
      host.startsWith('[') ||
      host.endsWith(']')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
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

async function resolveWikimediaFile(titleRaw: string): Promise<string | null> {
  const cleanTitle = titleRaw.trim().startsWith('File:')
    ? titleRaw.trim()
    : `File:${titleRaw.trim()}`;
  const params = new URLSearchParams({
    action: 'query',
    titles: cleanTitle,
    prop: 'imageinfo',
    iiprop: 'url',
    iiurlwidth: '640',
    format: 'json',
  });
  try {
    const res = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      2600,
      { method: 'GET', headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: Array<{ thumburl?: string; url?: string }> }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const info = pages[0]?.imageinfo?.[0];
    const thumb = info?.thumburl || info?.url || '';
    return isSafePublicHttpsUrl(thumb) ? thumb : null;
  } catch {
    return null;
  }
}

function extractMetaImage(html: string, baseUrl: URL): string | null {
  const patterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i,
  ];
  for (const re of patterns) {
    const match = html.match(re);
    const rawCandidate = match?.[1]?.trim();
    if (!rawCandidate) continue;
    try {
      const resolved = new URL(rawCandidate, baseUrl);
      const safe = isSafePublicHttpsUrl(resolved.toString());
      if (safe) {
        return safe.toString();
      }
    } catch {
      // Ignore malformed meta URL
    }
  }
  return null;
}

async function resolveWebsiteOgImage(websiteRaw: string): Promise<string | null> {
  const parsed = isSafePublicHttpsUrl(websiteRaw);
  if (!parsed) return null;

  try {
    let currentUrl = parsed;
    let res: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
      const attempt = await fetchWithTimeout(currentUrl.toString(), 2500, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': USER_AGENT,
        },
      });

      if (attempt.status >= 300 && attempt.status < 400) {
        const location = attempt.headers.get('Location');
        attempt.body?.cancel().catch(() => {});
        if (!location || hop >= MAX_REDIRECT_HOPS) {
          return null;
        }
        let nextCandidate: string;
        try {
          nextCandidate = new URL(location, currentUrl).toString();
        } catch {
          return null;
        }
        const safeNext = isSafePublicHttpsUrl(nextCandidate);
        if (!safeNext) {
          return null;
        }
        currentUrl = safeNext;
        continue;
      }

      res = attempt;
      break;
    }

    if (!res || !res.ok) return null;
    const ctype = res.headers.get('Content-Type') || '';
    if (!ctype.includes('text/html')) return null;
    const finalUrl = isSafePublicHttpsUrl(res.url || currentUrl.toString());
    if (!finalUrl) return null;
    const html = (await res.text()).slice(0, 65000);
    return extractMetaImage(html, finalUrl);
  } catch {
    return null;
  }
}

function getMeaningfulNameTokens(name: string): string[] {
  const stopWords = new Set([
    'restoran',
    'restaurant',
    'cafe',
    'coffee',
    'bistro',
    'kitchen',
    'house',
    'shop',
    'food',
    'kedai',
    'kafe',
    'bar',
    'grill',
  ]);
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 4 && !stopWords.has(tok));
}

function titleMatchesPlaceName(title: string, nameTokens: string[]): boolean {
  if (nameTokens.length === 0) return false;
  const lowerTitle = title.toLowerCase();
  return nameTokens.some((tok) => lowerTitle.includes(tok));
}

async function searchWikipediaOrCommonsPhoto(
  name: string,
  city: string,
): Promise<{ url: string; attribution: string } | null> {
  const nameTokens = getMeaningfulNameTokens(name);
  if (nameTokens.length === 0) return null;

  const queryStr = `${name} ${city}`.trim();

  // 1. Wikipedia pageimage search
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: queryStr,
      gsrlimit: '4',
      prop: 'pageimages',
      pithumbsize: '640',
      format: 'json',
    });
    const res = await fetchWithTimeout(
      `https://en.wikipedia.org/w/api.php?${params.toString()}`,
      2600,
      { method: 'GET', headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        query?: {
          pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
        };
      };
      for (const page of Object.values(data.query?.pages ?? {})) {
        if (
          page.title &&
          page.thumbnail?.source &&
          titleMatchesPlaceName(page.title, nameTokens) &&
          isSafePublicHttpsUrl(page.thumbnail.source)
        ) {
          return { url: page.thumbnail.source, attribution: 'Wikipedia' };
        }
      }
    }
  } catch {
    // Continue to Wikimedia Commons search
  }

  // 2. Wikimedia Commons file search
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: queryStr,
      gsrlimit: '5',
      prop: 'imageinfo',
      iiprop: 'url',
      iiurlwidth: '640',
      format: 'json',
    });
    const res = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      2600,
      { method: 'GET', headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string }> }
          >;
        };
      };
      for (const page of Object.values(data.query?.pages ?? {})) {
        const imgUrl = page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url || '';
        if (
          page.title &&
          imgUrl &&
          titleMatchesPlaceName(page.title, nameTokens) &&
          isSafePublicHttpsUrl(imgUrl)
        ) {
          return { url: imgUrl, attribution: 'Wikimedia Commons' };
        }
      }
    }
  } catch {
    // Fallback to aerial
  }

  return null;
}

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonResponse({ error: 'Origin not allowed.' }, cors.headers, 403);
  }
  return new Response(null, { status: 204, headers: cors.headers });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  const url = new URL(context.request.url);
  const name = (url.searchParams.get('name') || '').trim().slice(0, 120);
  const city = (url.searchParams.get('city') || '').trim().slice(0, 80);
  const directImage = (url.searchParams.get('image') || '').trim();
  const wikimedia = (url.searchParams.get('wikimedia') || '').trim();
  const website = (url.searchParams.get('website') || '').trim();

  if (directImage && isSafePublicHttpsUrl(directImage)) {
    return jsonResponse(
      {
        photoUrl: directImage,
        source: 'osm' satisfies PhotoSource,
        attribution: 'OpenStreetMap',
      },
      cors.headers,
    );
  }

  if (wikimedia) {
    const commonsUrl = await resolveWikimediaFile(wikimedia);
    if (commonsUrl) {
      return jsonResponse(
        {
          photoUrl: commonsUrl,
          source: 'wikimedia' satisfies PhotoSource,
          attribution: 'Wikimedia Commons',
        },
        cors.headers,
      );
    }
  }

  if (website) {
    const ogUrl = await resolveWebsiteOgImage(website);
    if (ogUrl) {
      return jsonResponse(
        {
          photoUrl: ogUrl,
          source: 'website' satisfies PhotoSource,
          attribution: 'Venue Website',
        },
        cors.headers,
      );
    }
  }

  if (name) {
    const searchHit = await searchWikipediaOrCommonsPhoto(name, city);
    if (searchHit) {
      return jsonResponse(
        {
          photoUrl: searchHit.url,
          source: 'wikimedia' satisfies PhotoSource,
          attribution: searchHit.attribution,
        },
        cors.headers,
      );
    }
  }

  return jsonResponse(
    {
      photoUrl: null,
      source: 'aerial' satisfies PhotoSource,
      attribution: 'Esri World Imagery',
    },
    cors.headers,
  );
}
