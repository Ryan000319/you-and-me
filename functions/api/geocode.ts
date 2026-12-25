interface PagesContext {
  request: Request;
}

interface GeocodedLocation {
  label: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  source: 'photon' | 'nominatim';
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    district?: string;
    suburb?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

const USER_AGENT = 'YouAndMeApp/1.0 (+https://you-and-me.pages.dev)';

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
      'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store',
      ...corsHeaders,
    },
  });
}

function stripEmojis(text: string): string {
  return text.replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim();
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

async function forwardPhoton(
  query: string,
  limit: number,
  latParam: number | null,
  lonParam: number | null,
): Promise<GeocodedLocation[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      limit: String(limit),
    });
    if (latParam !== null && lonParam !== null) {
      params.set('lat', latParam.toFixed(5));
      params.set('lon', lonParam.toFixed(5));
    }

    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?${params.toString()}`,
      3200,
      {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      },
    );
    if (!res.ok) return [];

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const features = Array.isArray(data.features) ? data.features : [];
    const parsed: GeocodedLocation[] = [];

    for (const feature of features) {
      const coords = feature.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const [lng, lat] = coords;
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;

      const props = feature.properties ?? {};
      const primary =
        props.name || props.district || props.suburb || props.city || query;
      const city = props.city || props.county || props.state || '';
      const country = props.country || '';
      const label =
        city && primary.toLowerCase() !== city.toLowerCase()
          ? `${primary}, ${city}`
          : primary;

      parsed.push({
        label: stripEmojis(label),
        city: stripEmojis(city || primary),
        country: stripEmojis(country),
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        source: 'photon',
      });
    }

    return parsed;
  } catch {
    return [];
  }
}

async function forwardNominatim(
  query: string,
  limit: number,
): Promise<GeocodedLocation[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      addressdetails: '1',
      limit: String(limit),
    });

    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      3500,
      {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      },
    );
    if (!res.ok) return [];

    const rows = (await res.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      address?: Record<string, string | undefined>;
    }>;
    if (!Array.isArray(rows)) return [];

    const parsed: GeocodedLocation[] = [];
    for (const row of rows) {
      const lat = Number(row.lat);
      const lng = Number(row.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const parts = (row.display_name || query)
        .split(',')
        .map((p) => stripEmojis(p.trim()))
        .filter(Boolean);
      const addr = row.address ?? {};
      const city = stripEmojis(
        addr.city || addr.town || addr.state || parts[1] || parts[0] || query,
      );
      const country = stripEmojis(addr.country || parts[parts.length - 1] || '');

      parsed.push({
        label: parts.slice(0, 2).join(', ') || stripEmojis(query),
        city,
        country,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        source: 'nominatim',
      });
    }

    return parsed;
  } catch {
    return [];
  }
}

async function reversePhoton(
  lat: number,
  lng: number,
): Promise<GeocodedLocation | null> {
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      3200,
      {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const first = data.features?.[0]?.properties;
    if (!first) return null;

    const area =
      first.district ||
      first.suburb ||
      first.name ||
      first.street ||
      first.city;
    const city = first.city || first.county || first.state || '';
    const country = first.country || '';
    if (!area && !city) return null;

    const primary = area || city;
    const label =
      city && primary.toLowerCase() !== city.toLowerCase()
        ? `${primary}, ${city}`
        : primary;

    return {
      label: stripEmojis(label),
      city: stripEmojis(city || primary),
      country: stripEmojis(country),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'photon',
    };
  } catch {
    return null;
  }
}

async function reverseNominatim(
  lat: number,
  lng: number,
): Promise<GeocodedLocation | null> {
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      3500,
      {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const addr = data.address ?? {};
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.town ||
      addr.city ||
      addr.state;
    const city = addr.city || addr.town || addr.state || '';
    const country = addr.country || '';
    if (!area && !city && !data.display_name) return null;

    const primary = area || city || (data.display_name || '').split(',')[0] || 'Your Area';
    const label =
      city && primary.toLowerCase() !== city.toLowerCase()
        ? `${primary}, ${city}`
        : primary;

    return {
      label: stripEmojis(label),
      city: stripEmojis(city || primary),
      country: stripEmojis(country),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'nominatim',
    };
  } catch {
    return null;
  }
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
  const mode = (url.searchParams.get('mode') || '').trim().toLowerCase();

  if (mode === 'reverse') {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return jsonResponse(
        { error: 'Valid lat and lng query parameters are required.' },
        cors.headers,
        400,
      );
    }

    const photon = await reversePhoton(lat, lng);
    if (photon) {
      return jsonResponse({ result: photon, source: 'photon' }, cors.headers);
    }
    const nominatim = await reverseNominatim(lat, lng);
    if (nominatim) {
      return jsonResponse({ result: nominatim, source: 'nominatim' }, cors.headers);
    }
    return jsonResponse({ result: null, source: 'empty' }, cors.headers);
  }

  const query = stripEmojis(url.searchParams.get('q') || '').slice(0, 100);
  if (!query) {
    return jsonResponse({ results: [], source: 'empty' }, cors.headers);
  }

  const rawLimit = Number(url.searchParams.get('limit') || '5');
  const limit = Math.max(1, Math.min(8, Number.isFinite(rawLimit) ? rawLimit : 5));
  const rawLat = url.searchParams.get('lat');
  const rawLon = url.searchParams.get('lon') ?? url.searchParams.get('lng');
  const latNum = rawLat !== null ? Number(rawLat) : null;
  const lonNum = rawLon !== null ? Number(rawLon) : null;
  const hasBias =
    latNum !== null &&
    lonNum !== null &&
    Number.isFinite(latNum) &&
    Number.isFinite(lonNum);

  const photonResults = await forwardPhoton(
    query,
    limit,
    hasBias ? latNum : null,
    hasBias ? lonNum : null,
  );
  if (photonResults.length > 0) {
    return jsonResponse({ results: photonResults, source: 'photon' }, cors.headers);
  }

  const nominatimResults = await forwardNominatim(query, limit);
  if (nominatimResults.length > 0) {
    return jsonResponse(
      { results: nominatimResults, source: 'nominatim' },
      cors.headers,
    );
  }

  return jsonResponse({ results: [], source: 'empty' }, cors.headers);
}
