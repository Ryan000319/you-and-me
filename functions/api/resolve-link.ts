interface PagesContext {
  request: Request;
}

type SocialPlatform = 'tiktok' | 'instagram' | 'xhs' | 'facebook' | 'maps';

const USER_AGENT =
  'Mozilla/5.0 (compatible; YouAndMeLinkPreview/1.0; +https://you-and-me.pages.dev)';
const MAX_REDIRECT_HOPS = 3;
const MAX_URL_LENGTH = 1024;

const ALLOWED_HOST_SUFFIXES: Array<{ suffix: string; source: SocialPlatform }> = [
  { suffix: 'tiktok.com', source: 'tiktok' },
  { suffix: 'instagram.com', source: 'instagram' },
  { suffix: 'instagr.am', source: 'instagram' },
  { suffix: 'xiaohongshu.com', source: 'xhs' },
  { suffix: 'xhslink.com', source: 'xhs' },
  { suffix: 'facebook.com', source: 'facebook' },
  { suffix: 'fb.watch', source: 'facebook' },
  { suffix: 'fb.com', source: 'facebook' },
  { suffix: 'maps.google.com', source: 'maps' },
  { suffix: 'maps.app.goo.gl', source: 'maps' },
  { suffix: 'goo.gl', source: 'maps' },
  { suffix: 'google.com', source: 'maps' },
];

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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
      'Cache-Control': 'no-store',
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

function classifyAllowedHost(parsed: URL): SocialPlatform | null {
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

  for (const entry of ALLOWED_HOST_SUFFIXES) {
    if (host === entry.suffix || host.endsWith(`.${entry.suffix}`)) {
      if (entry.suffix === 'google.com' && !parsed.pathname.toLowerCase().includes('/maps')) {
        return null;
      }
      if (entry.suffix === 'goo.gl' && host === 'goo.gl' && !parsed.pathname.toLowerCase().includes('/maps')) {
        return null;
      }
      return entry.source;
    }
  }
  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

function cleanText(input: string | undefined): string {
  if (!input) return '';
  return decodeHtmlEntities(input)
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
    'i',
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const match = html.match(patternA) || html.match(patternB);
  return cleanText(match?.[1]);
}

function extractTitleTag(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return cleanText(match?.[1]);
}

function resolveSafeImage(rawCandidate: string, baseUrl: URL): string {
  if (!rawCandidate) return '';
  try {
    const resolved = new URL(rawCandidate, baseUrl);
    const safe = isSafePublicHttpsUrl(resolved.toString());
    return safe ? safe.toString() : '';
  } catch {
    return '';
  }
}

function extractCanonical(html: string, fallback: string, baseUrl: URL): string {
  const candidates: string[] = [];
  const ogUrl = extractMetaContent(html, 'og:url');
  if (ogUrl) candidates.push(ogUrl);
  const linkMatch = html.match(
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
  );
  if (linkMatch?.[1]) candidates.push(decodeHtmlEntities(linkMatch[1].trim()));

  for (const candidate of candidates) {
    if (!candidate || candidate.length > MAX_URL_LENGTH) continue;
    try {
      const resolved = new URL(candidate, baseUrl);
      if (classifyAllowedHost(resolved) && resolved.toString().length <= MAX_URL_LENGTH) {
        return resolved.toString();
      }
    } catch {
      // Ignore malformed canonical URL
    }
  }
  return fallback;
}

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonResponse({ error: 'Origin not allowed.' }, cors.headers, 403);
  }
  return new Response(null, { status: 204, headers: cors.headers });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonResponse({ error: 'Origin not allowed.' }, cors.headers, 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, cors.headers, 400);
  }

  const rawUrl =
    typeof (rawBody as { url?: unknown })?.url === 'string'
      ? (rawBody as { url: string }).url.trim()
      : '';

  if (!rawUrl || rawUrl.length > MAX_URL_LENGTH) {
    return jsonResponse({ error: 'Missing or invalid url.' }, cors.headers, 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return jsonResponse({ error: 'Malformed URL.' }, cors.headers, 400);
  }

  const source = classifyAllowedHost(parsed);
  if (!source) {
    return jsonResponse(
      { error: 'URL host is not in the allowed social/maps domain list.' },
      cors.headers,
      403,
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    let title = '';
    let description = '';
    let image = '';
    let canonicalUrl = parsed.toString();

    // Try TikTok public oEmbed first when applicable for cleaner metadata
    if (source === 'tiktok') {
      try {
        const oembedRes = await fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(parsed.toString())}`,
          {
            method: 'GET',
            redirect: 'manual',
            headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
            signal: controller.signal,
          },
        );
        if (oembedRes.ok) {
          const oembed = (await oembedRes.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          title = cleanText(oembed.title);
          description = oembed.author_name
            ? cleanText(`Shared by ${oembed.author_name} on TikTok`)
            : '';
          if (typeof oembed.thumbnail_url === 'string') {
            const safeThumb = isSafePublicHttpsUrl(oembed.thumbnail_url);
            image = safeThumb ? safeThumb.toString() : '';
          }
        }
      } catch {
        // Fall through to HTML meta fetch
      }
    }

    if (!title) {
      let currentUrl = parsed;
      let response: Response | null = null;

      for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
        const attempt = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
          },
          signal: controller.signal,
        });

        if (attempt.status >= 300 && attempt.status < 400) {
          const location = attempt.headers.get('Location');
          attempt.body?.cancel().catch(() => {});
          if (!location) {
            return jsonResponse(
              { error: 'Redirect response missing Location header.' },
              cors.headers,
              502,
            );
          }
          if (hop >= MAX_REDIRECT_HOPS) {
            return jsonResponse(
              { error: 'Too many redirects.' },
              cors.headers,
              502,
            );
          }

          let nextUrl: URL;
          try {
            nextUrl = new URL(location, currentUrl);
          } catch {
            return jsonResponse(
              { error: 'Redirect target is malformed.' },
              cors.headers,
              403,
            );
          }

          if (!classifyAllowedHost(nextUrl)) {
            return jsonResponse(
              { error: 'Redirect target is not in the allowed social/maps domain list.' },
              cors.headers,
              403,
            );
          }

          currentUrl = nextUrl;
          continue;
        }

        response = attempt;
        break;
      }

      if (response) {
        canonicalUrl = currentUrl.toString();
        if (response.ok) {
          const html = (await response.text()).slice(0, 260000);
          title =
            extractMetaContent(html, 'og:title') ||
            extractMetaContent(html, 'twitter:title') ||
            extractTitleTag(html);
          description =
            extractMetaContent(html, 'og:description') ||
            extractMetaContent(html, 'twitter:description') ||
            extractMetaContent(html, 'description');
          const rawImage =
            extractMetaContent(html, 'og:image') ||
            extractMetaContent(html, 'twitter:image');
          image = resolveSafeImage(rawImage, currentUrl);
          canonicalUrl = extractCanonical(html, canonicalUrl, currentUrl);
        }
      }
    }

    return jsonResponse(
      {
        title: title.slice(0, 180),
        description: description.slice(0, 320),
        image,
        source,
        canonicalUrl,
      },
      cors.headers,
    );
  } catch {
    return jsonResponse(
      {
        title: '',
        description: '',
        image: '',
        source,
        canonicalUrl: parsed.toString(),
      },
      cors.headers,
    );
  } finally {
    clearTimeout(timer);
  }
}
