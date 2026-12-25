interface PagesContext {
  request: Request;
}

type SocialSourceKey = 'maps' | 'xhs' | 'tiktok' | 'instagram' | 'facebook';
type PlaceCategory =
  | 'matcha'
  | 'ramen'
  | 'pasta'
  | 'bistro'
  | 'dessert'
  | 'rooftop'
  | 'brunch'
  | 'fusion';

interface SocialProof {
  label: string;
  snippet: string;
  url?: string;
}

interface Place {
  id: string;
  name: string;
  neighborhood: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  priceLevel: '$' | '$$' | '$$$' | '$$$$';
  walkMins: number;
  openUntil: string;
  category: PlaceCategory;
  image: string;
  cuisine?: string;
  website?: string;
  phone?: string;
  openingHours?: string;
  wikimediaCommons?: string;
  photoSource?: 'osm' | 'wikimedia' | 'website' | 'aerial';
  hasRealRating?: boolean;
  quote: string;
  specialties: string[];
  vibeTags: string[];
  matchScore: number;
  consensusCount: number;
  socialProofs: Record<SocialSourceKey, SocialProof>;
}

interface RawCandidate {
  id: string;
  name: string;
  lat: number;
  lng: number;
  cuisine: string;
  amenity: string;
  neighborhood: string;
  city: string;
  address: string;
  openingHours?: string;
  description?: string;
  website?: string;
  phone?: string;
  image?: string;
  wikimediaCommons?: string;
  richness: number;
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

const CATEGORY_CYCLE: PlaceCategory[] = [
  'matcha',
  'ramen',
  'pasta',
  'rooftop',
  'brunch',
  'fusion',
];

function jsonResponse(
  body: unknown,
  corsHeaders: Record<string, string>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? 'public, max-age=120' : 'no-store',
      ...corsHeaders,
    },
  });
}

function stripEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sLat = Math.sin(dLat / 2);
  const sLng = Math.sin(dLng / 2);
  const h =
    sLat * sLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sLng * sLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function estimateWalkMins(distanceKm: number): number {
  return Math.max(3, Math.round(((distanceKm * 1.22) / 4.8) * 60));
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

function inferCategory(
  name: string,
  cuisine: string,
  amenity: string,
  fallbackIndex: number,
): PlaceCategory {
  const combined = `${name} ${cuisine} ${amenity}`.toLowerCase();
  if (/matcha|tea|kissaten|hojicha|boba|bubble/.test(combined)) return 'matcha';
  if (/ramen|noodle|udon|soba|pho|gyoza|izakaya|dim sum|laksa/.test(combined)) {
    return 'ramen';
  }
  if (/italian|pasta|pizza|trattoria|osteria/.test(combined)) return 'pasta';
  if (
    /thai|korean|bbq|spicy|curry|asian|fusion|malay|nasi|indian|mexican|taco|vietnamese|seafood|sushi/.test(
      combined,
    )
  ) {
    return 'fusion';
  }
  if (/bakery|patisserie|dessert|cake|ice_cream|sweet|parfait|gelato/.test(combined)) {
    return 'dessert';
  }
  if (/bar|pub|rooftop|terrace|wine|cocktail|lounge|steak|grill|bistro/.test(combined)) {
    return 'rooftop';
  }
  if (/cafe|coffee|brunch|breakfast|pancake|burger|sandwich/.test(combined)) {
    return fallbackIndex % 2 === 0 ? 'brunch' : 'matcha';
  }
  return CATEGORY_CYCLE[fallbackIndex % CATEGORY_CYCLE.length];
}

function buildSpecialties(cuisine: string): string[] {
  if (!cuisine) return [];
  return cuisine
    .split(/[,;_/]/)
    .map((s) => stripEmojis(s.trim()))
    .filter((s) => s.length >= 2 && s.length <= 28)
    .slice(0, 3)
    .map((s) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`);
}

function buildVibes(amenity: string, cuisine: string): string[] {
  const tags: string[] = [];
  if (amenity) {
    const cleanAmenity = amenity.replace(/_/g, ' ');
    tags.push(`${cleanAmenity.charAt(0).toUpperCase()}${cleanAmenity.slice(1)}`);
  }
  if (cuisine) {
    const firstCuisine = cuisine.split(/[,;_/]/)[0]?.trim();
    if (firstCuisine) {
      tags.push(`${firstCuisine.charAt(0).toUpperCase()}${firstCuisine.slice(1)}`);
    }
  }
  return tags;
}

function buildQuote(
  name: string,
  neighborhood: string,
  amenity: string,
  cuisine: string,
): string {
  const venueType = amenity ? amenity.replace(/_/g, ' ') : 'dining spot';
  if (cuisine) {
    return `${name} is a ${cuisine} ${venueType} located in ${neighborhood} (OpenStreetMap).`;
  }
  return `${name} is a mapped ${venueType} in ${neighborhood} (OpenStreetMap).`;
}

function parseClosingHour(openingHours: string | undefined): string {
  if (!openingHours) return '';
  const match = openingHours.match(/-(\d{2}:\d{2})/);
  return match?.[1] || '';
}

function buildSocialProofs(
  name: string,
  neighborhood: string,
  lat: number,
  lng: number,
): Record<SocialSourceKey, SocialProof> {
  const qName = encodeURIComponent(`${name} ${neighborhood}`.trim());

  return {
    maps: {
      label: 'Open in Google Maps',
      snippet: `View photos, live hours, and guest reviews for ${name} on Google Maps.`,
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${lat},${lng}`,
    },
    xhs: {
      label: 'Search Xiaohongshu',
      snippet: `Search notes and photos for ${name} around ${neighborhood}.`,
      url: `https://www.xiaohongshu.com/search_result?keyword=${qName}`,
    },
    tiktok: {
      label: 'Search TikTok clips',
      snippet: `Watch short food clips and walkthroughs for ${name}.`,
      url: `https://www.tiktok.com/search?q=${qName}`,
    },
    instagram: {
      label: 'Search Instagram',
      snippet: `Browse photos and ambience tags for ${name}.`,
      url: `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(name)}`,
    },
    facebook: {
      label: 'Search Facebook',
      snippet: `Check community posts and local recommendations for ${name}.`,
      url: `https://www.facebook.com/search/top/?q=${qName}`,
    },
  };
}

function buildOverpassQuery(
  lat: number,
  lng: number,
  craving: string,
): string {
  const q = craving.toLowerCase().trim();
  const radius = q ? 3500 : 2800;
  const latStr = lat.toFixed(5);
  const lngStr = lng.toFixed(5);
  let filter = '["amenity"~"^(restaurant|cafe|bakery|bar|fast_food)$"]["name"]';

  if (/coffee|cafe|espresso|latte|matcha|tea|boba/.test(q)) {
    filter = '["amenity"~"^(cafe|bakery|restaurant)$"]["name"]';
  } else if (/bar|rooftop|cocktail|wine|pub/.test(q)) {
    filter = '["amenity"~"^(bar|pub|restaurant)$"]["name"]';
  } else if (/bakery|dessert|cake|pastry|sweet|parfait|gelato|ice cream/.test(q)) {
    filter = '["amenity"~"^(cafe|bakery|ice_cream|restaurant)$"]["name"]';
  }

  return `[out:json][timeout:5];(node${filter}(around:${radius},${latStr},${lngStr});way${filter}(around:${radius},${latStr},${lngStr}););out center 36;`;
}

async function queryNominatim(
  lat: number,
  lng: number,
  craving: string,
  area: string,
  delta = 0.055,
  fallbackCuisine = '',
): Promise<RawCandidate[]> {
  const viewbox = `${(lng - delta).toFixed(5)},${(lat + delta).toFixed(5)},${(lng + delta).toFixed(5)},${(lat - delta).toFixed(5)}`;
  const searchTerm = craving
    ? `${craving}${area ? ` ${area}` : ''}`
    : `restaurant ${area || ''}`.trim();

  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    extratags: '1',
    bounded: '1',
    viewbox,
    limit: '12',
    q: searchTerm,
  });

  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      3400,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
      },
    );
    if (!res.ok) return [];

    const rows = (await res.json()) as Array<{
      osm_id?: number;
      name?: string;
      display_name?: string;
      lat?: string;
      lon?: string;
      class?: string;
      type?: string;
      address?: Record<string, string | undefined>;
      extratags?: Record<string, string | undefined>;
    }>;

    if (!Array.isArray(rows)) return [];
    const out: RawCandidate[] = [];

    for (const row of rows) {
      const rLat = Number(row.lat);
      const rLng = Number(row.lon);
      if (!Number.isFinite(rLat) || !Number.isFinite(rLng)) continue;
      if (haversineKm(lat, lng, rLat, rLng) > 10) continue;

      const rawName = row.name || (row.display_name || '').split(',')[0] || '';
      const name = stripEmojis(rawName);
      if (!name || name.length < 2 || name.length > 52) continue;

      const cls = (row.class || '').toLowerCase();
      const typ = (row.type || '').toLowerCase();
      const isDining =
        ['restaurant', 'cafe', 'bar', 'pub', 'bakery', 'fast_food', 'ice_cream', 'food_court', 'biergarten'].includes(typ) ||
        cls === 'amenity' ||
        Boolean(row.extratags?.cuisine);
      if (!isDining) continue;

      const addr = row.address ?? {};
      const subArea = stripEmojis(
        addr.suburb ||
          addr.neighbourhood ||
          addr.quarter ||
          addr.city_district ||
          area.split(',')[0] ||
          'Neighborhood',
      );
      const city = stripEmojis(
        addr.city || addr.town || addr.state || area.split(',')[1] || subArea,
      );
      const street = addr.road
        ? `${addr.house_number ? `${addr.house_number} ` : ''}${addr.road}`
        : '';

      out.push({
        id: `nom-${row.osm_id || hashString(`${name}-${rLat}`)}`,
        name,
        lat: rLat,
        lng: rLng,
        cuisine: stripEmojis(row.extratags?.cuisine || fallbackCuisine),
        amenity: typ || 'restaurant',
        neighborhood: subArea,
        city,
        address: stripEmojis(street ? `${street}, ${subArea}, ${city}` : `${subArea}, ${city}`),
        openingHours: row.extratags?.opening_hours,
        description: row.extratags?.description,
        website: row.extratags?.website || row.extratags?.['contact:website'],
        phone: row.extratags?.phone || row.extratags?.['contact:phone'],
        image:
          row.extratags?.image && /^https:\/\//i.test(row.extratags.image)
            ? row.extratags.image
            : undefined,
        wikimediaCommons: row.extratags?.wikimedia_commons,
        richness:
          5 +
          (row.extratags?.cuisine ? 3 : 0) +
          (row.extratags?.opening_hours ? 2 : 0) +
          (row.extratags?.website || row.extratags?.image ? 2 : 0),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function queryPhoton(
  lat: number,
  lng: number,
  craving: string,
  area: string,
  fallbackCuisine = '',
): Promise<RawCandidate[]> {
  const q = craving || 'cafe';
  const params = new URLSearchParams({
    q,
    lat: lat.toFixed(5),
    lon: lng.toFixed(5),
    limit: '12',
  });

  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?${params.toString()}`,
      3000,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
      },
    );
    if (!res.ok) return [];

    const data = (await res.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          osm_key?: string;
          osm_value?: string;
          name?: string;
          street?: string;
          housenumber?: string;
          district?: string;
          suburb?: string;
          city?: string;
          state?: string;
        };
      }>;
    };

    const features = Array.isArray(data.features) ? data.features : [];
    const out: RawCandidate[] = [];

    for (const f of features) {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const [rLng, rLat] = coords;
      if (!Number.isFinite(rLat) || !Number.isFinite(rLng)) continue;
      if (haversineKm(lat, lng, rLat, rLng) > 10) continue;

      const props = f.properties ?? {};
      const name = stripEmojis(props.name || '');
      if (!name || name.length < 2 || name.length > 52) continue;

      const osmValue = (props.osm_value || '').toLowerCase();
      const osmKey = (props.osm_key || '').toLowerCase();
      const isDining =
        ['restaurant', 'cafe', 'bar', 'pub', 'bakery', 'fast_food', 'ice_cream', 'food_court', 'coffee', 'tea', 'pastry'].includes(
          osmValue,
        ) ||
        (osmKey === 'shop' && ['bakery', 'coffee', 'tea', 'pastry', 'confectionery'].includes(osmValue));
      if (!isDining) continue;

      const subArea = stripEmojis(
        props.district || props.suburb || area.split(',')[0] || 'Neighborhood',
      );
      const city = stripEmojis(
        props.city || props.state || area.split(',')[1] || subArea,
      );
      const street = props.street
        ? `${props.housenumber ? `${props.housenumber} ` : ''}${props.street}`
        : '';

      out.push({
        id: `ph-${props.osm_id || hashString(`${name}-${rLat}`)}`,
        name,
        lat: rLat,
        lng: rLng,
        cuisine: fallbackCuisine,
        amenity: osmValue || 'restaurant',
        neighborhood: subArea,
        city,
        address: stripEmojis(street ? `${street}, ${subArea}, ${city}` : `${subArea}, ${city}`),
        richness: 4,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function queryOverpassMirrors(
  lat: number,
  lng: number,
  craving: string,
  area: string,
): Promise<RawCandidate[]> {
  const query = buildOverpassQuery(lat, lng, craving);
  const mirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  const attemptMirror = async (endpoint: string): Promise<RawCandidate[]> => {
    const res = await fetchWithTimeout(endpoint, 5000, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const payload = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat?: number; lon?: number };
        tags?: Record<string, string | undefined>;
      }>;
    };

    const elements = Array.isArray(payload.elements) ? payload.elements : [];
    const out: RawCandidate[] = [];
    const areaParts = area.split(',').map((p) => stripEmojis(p.trim())).filter(Boolean);
    const defaultSub = areaParts[0] || 'Neighborhood';
    const defaultCity = areaParts[1] || areaParts[0] || 'City';

    for (const el of elements) {
      const name = stripEmojis(el.tags?.['name:en'] || el.tags?.name || '');
      if (!name || name.length < 2 || name.length > 52) continue;

      const rLat = el.lat ?? el.center?.lat;
      const rLng = el.lon ?? el.center?.lon;
      if (typeof rLat !== 'number' || typeof rLng !== 'number') continue;

      const tags = el.tags ?? {};
      const subArea = stripEmojis(
        tags['addr:suburb'] || tags['addr:quarter'] || tags['addr:district'] || defaultSub,
      );
      const city = stripEmojis(tags['addr:city'] || defaultCity);
      const street = tags['addr:street']
        ? `${tags['addr:housenumber'] ? `${tags['addr:housenumber']} ` : ''}${tags['addr:street']}`
        : '';

      let richness = 2;
      if (tags.cuisine) richness += 4;
      if (tags.opening_hours) richness += 2;
      if (street) richness += 2;

      out.push({
        id: `osm-${el.id}`,
        name,
        lat: rLat,
        lng: rLng,
        cuisine: stripEmojis((tags.cuisine || '').replace(/[;_]/g, ', ')),
        amenity: tags.amenity || 'restaurant',
        neighborhood: subArea,
        city,
        address: stripEmojis(
          tags['addr:full'] || (street ? `${street}, ${subArea}, ${city}` : `${subArea}, ${city}`),
        ),
        openingHours: tags.opening_hours,
        description: tags.description,
        website: tags.website || tags['contact:website'],
        phone: tags.phone || tags['contact:phone'],
        image: tags.image && /^https:\/\//i.test(tags.image) ? tags.image : undefined,
        wikimediaCommons: tags.wikimedia_commons,
        richness: richness + (tags.website || tags['contact:website'] || tags.image ? 2 : 0),
      });
    }
    return out;
  };

  try {
    return await Promise.any(
      mirrors.map(async (endpoint) => {
        const results = await attemptMirror(endpoint);
        if (results.length === 0) throw new Error('Empty');
        return results;
      }),
    );
  } catch {
    return [];
  }
}

function deduplicateAndRank(
  candidates: RawCandidate[],
  lat: number,
  lng: number,
  craving: string,
  limit: number,
): Place[] {
  const cravingLower = craving.toLowerCase().trim();
  const cravingTokens = cravingLower
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3);

  const unique: RawCandidate[] = [];
  const seenNames = new Set<string>();

  for (const c of candidates) {
    const norm = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!norm || seenNames.has(norm)) continue;

    const nearDup = unique.some(
      (existing) =>
        haversineKm(existing.lat, existing.lng, c.lat, c.lng) < 0.05 &&
        (existing.name.toLowerCase().includes(c.name.toLowerCase()) ||
          c.name.toLowerCase().includes(existing.name.toLowerCase())),
    );
    if (nearDup) continue;

    seenNames.add(norm);
    unique.push(c);
  }

  const scored = unique.map((c) => {
    const distKm = haversineKm(lat, lng, c.lat, c.lng);
    let score = c.richness * 4 + Math.max(0, 12 - distKm * 3);
    const hay = `${c.name} ${c.cuisine} ${c.amenity}`.toLowerCase();

    for (const token of cravingTokens) {
      if (hay.includes(token)) score += 28;
    }
    if (cravingLower.includes('coffee') || cravingLower.includes('cafe') || cravingLower.includes('latte') || cravingLower.includes('matcha') || cravingLower.includes('tea')) {
      if (c.amenity === 'cafe' || c.amenity === 'bakery' || hay.includes('coffee') || hay.includes('cafe')) {
        score += 28;
      }
    }
    if (/(ramen|noodle|soup|pasta|sushi|burger|bistro|steak|dinner|supper)/.test(cravingLower)) {
      if (c.amenity === 'restaurant' || c.amenity === 'fast_food' || hay.includes('restaurant') || hay.includes('noodle') || hay.includes('ramen')) {
        score += 22;
      } else if (c.amenity === 'cafe' && !hay.includes('ramen') && !hay.includes('noodle')) {
        score -= 8;
      }
    }
    if (cravingLower.includes('ramen') && hay.includes('ramen')) score += 32;
    if (cravingLower.includes('pasta') && (hay.includes('italian') || hay.includes('pasta'))) {
      score += 30;
    }
    if (cravingLower.includes('burger') && hay.includes('burger')) score += 32;
    if (cravingLower.includes('bar') && (c.amenity === 'bar' || c.amenity === 'pub')) {
      score += 24;
    }

    return { c, score, distKm };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  return top.map(({ c, distKm }, idx) => {
    const category = inferCategory(c.name, c.cuisine, c.amenity, idx);
    const matchScore = Math.min(98, Math.max(82, 96 - idx * 2));
    const specialties = buildSpecialties(c.cuisine);
    const spotLat = Number(c.lat.toFixed(6));
    const spotLng = Number(c.lng.toFixed(6));
    const osmImage = c.image && /^https:\/\//i.test(c.image) ? c.image : '';

    return {
      id: c.id,
      name: c.name,
      neighborhood: c.neighborhood,
      city: c.city,
      address: c.address,
      lat: spotLat,
      lng: spotLng,
      rating: 0,
      reviewCount: 0,
      priceLevel: '$$',
      walkMins: Math.min(35, estimateWalkMins(distKm)),
      openUntil: parseClosingHour(c.openingHours),
      category,
      image: osmImage,
      cuisine: c.cuisine || undefined,
      website: c.website,
      phone: c.phone,
      openingHours: c.openingHours,
      wikimediaCommons: c.wikimediaCommons,
      photoSource: osmImage ? 'osm' : 'aerial',
      hasRealRating: false,
      quote: c.description
        ? stripEmojis(c.description).slice(0, 140)
        : buildQuote(c.name, c.neighborhood, c.amenity, c.cuisine),
      specialties,
      vibeTags: buildVibes(c.amenity, c.cuisine),
      matchScore,
      consensusCount: 1,
      socialProofs: buildSocialProofs(
        c.name,
        c.neighborhood,
        spotLat,
        spotLng,
      ),
    };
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
  const url = new URL(context.request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));
  const q = stripEmojis(url.searchParams.get('q') || '').slice(0, 80);
  const area = stripEmojis(url.searchParams.get('area') || '').slice(0, 80);
  const rawLimit = Number(url.searchParams.get('limit') || '12');
  const limit = Math.max(1, Math.min(12, Number.isFinite(rawLimit) ? rawLimit : 8));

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

  // Respect Nominatim's 1 req/s usage policy: at most one Nominatim query per request
  const [photonRes, overpassRes, nomRes] = await Promise.all([
    queryPhoton(lat, lng, q, area),
    queryOverpassMirrors(lat, lng, q, area),
    queryNominatim(lat, lng, q, area),
  ]);

  let combined = [...nomRes, ...photonRes, ...overpassRes];

  // If a narrow craving query in a smaller town returned few hits, widen via Photon
  // instead of fanning out additional parallel Nominatim calls.
  if (combined.length < 8 && q) {
    const [broadPhotonRest, broadPhotonCafe, broadPhotonBakery] = await Promise.all([
      queryPhoton(lat, lng, 'restaurant', area),
      queryPhoton(lat, lng, 'cafe', area),
      queryPhoton(lat, lng, 'bakery', area),
    ]);
    combined = [
      ...combined,
      ...broadPhotonRest,
      ...broadPhotonCafe,
      ...broadPhotonBakery,
    ];
  }

  const places = deduplicateAndRank(combined, lat, lng, q, limit);

  if (places.length > 0) {
    return jsonResponse(
      {
        places,
        source: 'live-osm',
        query: q,
        area,
      },
      cors.headers,
    );
  }

  return jsonResponse(
    {
      places: [],
      source: 'fallback',
      query: q,
      area,
    },
    cors.headers,
  );
}
