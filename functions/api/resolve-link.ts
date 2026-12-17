interface PagesContext {
  request: Request;
}

type SocialPlatform = 'tiktok' | 'instagram' | 'xhs' | 'facebook' | 'maps';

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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

function classifyAllowedHost(parsed: URL): SocialPlatform | null {
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== '443') return null;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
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
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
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

function extractCanonical(html: string, fallback: string): string {
  const ogUrl = extractMetaContent(html, 'og:url');
  if (ogUrl && ogUrl.startsWith('https://')) return ogUrl;
  const linkMatch = html.match(
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
  );
  if (linkMatch?.[1] && linkMatch[1].startsWith('https://')) {
    return linkMatch[1];
  }
  return fallback;
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawUrl =
    typeof (rawBody as { url?: unknown })?.url === 'string'
      ? (rawBody as { url: string }).url.trim()
      : '';

  if (!rawUrl || rawUrl.length > 1024) {
    return jsonResponse({ error: 'Missing or invalid url.' }, 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return jsonResponse({ error: 'Malformed URL.' }, 400);
  }

  const source = classifyAllowedHost(parsed);
  if (!source) {
    return jsonResponse(
      { error: 'URL host is not in the allowed social/maps domain list.' },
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
            headers: { Accept: 'application/json' },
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
          image = typeof oembed.thumbnail_url === 'string' ? oembed.thumbnail_url : '';
        }
      } catch {
        // Fall through to HTML meta fetch
      }
    }

    if (!title) {
      const response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; YouAndMeLinkPreview/1.0; +https://youandme.app)',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: controller.signal,
      });

      const finalUrl = response.url || parsed.toString();
      try {
        const finalParsed = new URL(finalUrl);
        if (classifyAllowedHost(finalParsed)) {
          canonicalUrl = finalParsed.toString();
        }
      } catch {
        // Keep original canonicalUrl
      }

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
        image =
          extractMetaContent(html, 'og:image') ||
          extractMetaContent(html, 'twitter:image');
        canonicalUrl = extractCanonical(html, canonicalUrl);
      }
    }

    return jsonResponse({
      title: title.slice(0, 180),
      description: description.slice(0, 320),
      image: image.startsWith('https://') ? image : '',
      source,
      canonicalUrl,
    });
  } catch {
    return jsonResponse({
      title: '',
      description: '',
      image: '',
      source,
      canonicalUrl: parsed.toString(),
    });
  } finally {
    clearTimeout(timer);
  }
}
