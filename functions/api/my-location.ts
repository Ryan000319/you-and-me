interface CloudflareGeoProperties {
  city?: string;
  region?: string;
  country?: string;
  latitude?: string | number;
  longitude?: string | number;
}

interface CloudflarePagesRequest extends Request {
  cf?: CloudflareGeoProperties;
}

interface PagesContext {
  request: CloudflarePagesRequest;
}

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

function cleanLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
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

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonResponse({ error: 'Origin not allowed.' }, cors.headers, 403);
  }
  return new Response(null, { status: 204, headers: cors.headers });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  const cf = context.request.cf;
  if (!cf) {
    return jsonResponse({ ok: false }, cors.headers);
  }

  const lat = Number(cf.latitude);
  const lng = Number(cf.longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return jsonResponse({ ok: false }, cors.headers);
  }

  const city = cleanLabel(cf.city);
  const region = cleanLabel(cf.region);
  const country = cleanLabel(cf.country);

  const label =
    city && region && city.toLowerCase() !== region.toLowerCase()
      ? `${city}, ${region}`
      : city || region || country || 'Your Area';

  return jsonResponse(
    {
      ok: true,
      label,
      city: city || region || label,
      country,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'edge-ip',
    },
    cors.headers,
  );
}
