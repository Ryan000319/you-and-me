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

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function cleanLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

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

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const cf = context.request.cf;
  if (!cf) {
    return jsonResponse({ ok: false });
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
    return jsonResponse({ ok: false });
  }

  const city = cleanLabel(cf.city);
  const region = cleanLabel(cf.region);
  const country = cleanLabel(cf.country);

  const label =
    city && region && city.toLowerCase() !== region.toLowerCase()
      ? `${city}, ${region}`
      : city || region || country || 'Your Area';

  return jsonResponse({
    ok: true,
    label,
    city: city || region || label,
    country,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: 'edge-ip',
  });
}
