interface PagesContext {
  request: Request;
}

type PhotoSource = 'osm' | 'wikimedia' | 'website' | 'aerial';

const USER_AGENT = 'YouAndMeApp/1.0 (+https://you-and-me-6yk.pages.dev)';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
      ...CORS_HEADERS,
    },
  });
}

function isSafePublicHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host === '0.0.0.0' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host) ||
      host.includes(':')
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
      if (resolved.protocol === 'https:' && isSafePublicHttpsUrl(resolved.toString())) {
        return resolved.toString();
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
    const res = await fetchWithTimeout(parsed.toString(), 2500, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': USER_AGENT,
      },
    });
    if (!res.ok) return null;
    const ctype = res.headers.get('Content-Type') || '';
    if (!ctype.includes('text/html')) return null;
    const finalUrl = isSafePublicHttpsUrl(res.url || parsed.toString());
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

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const name = (url.searchParams.get('name') || '').trim().slice(0, 120);
  const city = (url.searchParams.get('city') || '').trim().slice(0, 80);
  const directImage = (url.searchParams.get('image') || '').trim();
  const wikimedia = (url.searchParams.get('wikimedia') || '').trim();
  const website = (url.searchParams.get('website') || '').trim();

  if (directImage && isSafePublicHttpsUrl(directImage)) {
    return jsonResponse({
      photoUrl: directImage,
      source: 'osm' satisfies PhotoSource,
      attribution: 'OpenStreetMap',
    });
  }

  if (wikimedia) {
    const commonsUrl = await resolveWikimediaFile(wikimedia);
    if (commonsUrl) {
      return jsonResponse({
        photoUrl: commonsUrl,
        source: 'wikimedia' satisfies PhotoSource,
        attribution: 'Wikimedia Commons',
      });
    }
  }

  if (website) {
    const ogUrl = await resolveWebsiteOgImage(website);
    if (ogUrl) {
      return jsonResponse({
        photoUrl: ogUrl,
        source: 'website' satisfies PhotoSource,
        attribution: 'Venue Website',
      });
    }
  }

  if (name) {
    const searchHit = await searchWikipediaOrCommonsPhoto(name, city);
    if (searchHit) {
      return jsonResponse({
        photoUrl: searchHit.url,
        source: 'wikimedia' satisfies PhotoSource,
        attribution: searchHit.attribution,
      });
    }
  }

  return jsonResponse({
    photoUrl: null,
    source: 'aerial' satisfies PhotoSource,
    attribution: 'Esri World Imagery',
  });
}
