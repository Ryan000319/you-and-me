interface HtmlElement {
  setInnerContent(content: string): void;
  setAttribute(name: string, value: string): void;
}

interface HtmlRewriterInstance {
  on(selector: string, handlers: { element: (el: HtmlElement) => void }): HtmlRewriterInstance;
  transform(response: Response): Response;
}

declare const HTMLRewriter: new () => HtmlRewriterInstance;

interface MiddlewareContext {
  request: Request;
  next(): Promise<Response>;
}

interface InvitePreviewPayload {
  venueName?: unknown;
  neighborhood?: unknown;
  city?: unknown;
  hostName?: unknown;
  guestName?: unknown;
  dateISO?: unknown;
  time24?: unknown;
  personalNote?: unknown;
  image?: unknown;
}

function decodeBase64UrlInvite(token: string): InvitePreviewPayload | null {
  try {
    const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as InvitePreviewPayload;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.venueName !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeAttributeText(value: unknown, fallback = '', maxLen = 180): string {
  if (typeof value !== 'string') return fallback;
  const stripped = value
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (stripped || fallback).slice(0, maxLen);
}

function resolveAbsoluteImageUrl(origin: string, rawImage: unknown): string {
  const fallback = `${origin}/images/brand-emblem.png`;
  if (typeof rawImage !== 'string') return fallback;
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  return fallback;
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const { request } = context;
  if (request.method !== 'GET') {
    return context.next();
  }

  const url = new URL(request.url);
  const inviteToken = url.searchParams.get('invite');
  if (!inviteToken || (url.pathname !== '/' && url.pathname !== '/index.html')) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const payload = decodeBase64UrlInvite(inviteToken);
  if (!payload) {
    return response;
  }

  const venueName = sanitizeAttributeText(payload.venueName, 'Date Spot', 80);
  const neighborhood = sanitizeAttributeText(payload.neighborhood, '', 50);
  const hostName = sanitizeAttributeText(payload.hostName, 'Someone special', 40);
  const dateISO = sanitizeAttributeText(payload.dateISO, '', 20);
  const time24 = sanitizeAttributeText(payload.time24, '', 16);
  const note = sanitizeAttributeText(payload.personalNote, '', 120);

  const ogTitle = `${hostName} invited you to ${venueName}`;
  const whenParts = [neighborhood, dateISO, time24].filter(Boolean).join(' · ');
  const ogDescription = note
    ? `${whenParts ? `${whenParts} — ` : ''}${note}`
    : `${whenParts || 'Tap to view the keepsake date card, map, and RSVP.'}`;
  const ogImage = resolveAbsoluteImageUrl(url.origin, payload.image);

  return new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(`${ogTitle} | You & Me`);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', ogTitle);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', ogDescription);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', ogImage);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', ogTitle);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', ogDescription);
      },
    })
    .transform(response);
}
