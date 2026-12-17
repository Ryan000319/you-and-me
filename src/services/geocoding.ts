import {
  DEFAULT_MIDPOINT,
  SEED_PLACES,
  SOCIAL_SOURCE_META,
} from '../data/seedData';
import type {
  MidpointInfo,
  Place,
  PlaceCategory,
  SocialProof,
  SocialSourceKey,
} from '../types';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GeocodedLocation {
  label: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  source: 'photon' | 'nominatim' | 'fallback';
}

export interface DetectedUserLocation {
  label: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  source: 'gps' | 'fallback';
}

const EARTH_RADIUS_KM = 6371;
const WALKING_SPEED_KMH = 4.8; // ~80 m/min comfortable date stroll

const DEFAULT_FALLBACK_LOCATION: DetectedUserLocation = {
  label: 'Nakameguro',
  city: 'Tokyo',
  country: 'Japan',
  lat: 35.6443,
  lng: 139.6991,
  source: 'fallback',
};

const FALLBACK_LOCATIONS: Array<{
  aliases: string[];
  label: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
}> = [
  {
    aliases: ['nakameguro', 'meguro canal', 'naka-meguro', 'aobadai'],
    label: 'Nakameguro',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6443,
    lng: 139.6991,
  },
  {
    aliases: ['daikanyama', 'sarugakucho'],
    label: 'Daikanyama',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6481,
    lng: 139.7031,
  },
  {
    aliases: ['ebisu', 'ebisu garden', 'ebisu-nishi'],
    label: 'Ebisu',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6467,
    lng: 139.7101,
  },
  {
    aliases: ['shibuya', 'shibuya station', 'shibuya crossing'],
    label: 'Shibuya',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.658,
    lng: 139.7016,
  },
  {
    aliases: ['harajuku', 'omotesando', 'aoyama'],
    label: 'Omotesando',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6652,
    lng: 139.7125,
  },
  {
    aliases: ['shinjuku', 'shinjuku station'],
    label: 'Shinjuku',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6896,
    lng: 139.7006,
  },
  {
    aliases: ['roppongi', 'azabu', 'azabujuban'],
    label: 'Roppongi',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6628,
    lng: 139.7314,
  },
  {
    aliases: ['ginza', 'tokyo station', 'marunouchi', 'tokyo'],
    label: 'Ginza, Tokyo',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6717,
    lng: 139.765,
  },
  {
    aliases: ['shimokitazawa', 'shimokita'],
    label: 'Shimokitazawa',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6616,
    lng: 139.6682,
  },
  {
    aliases: ['jiyugaoka'],
    label: 'Jiyugaoka',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6073,
    lng: 139.6687,
  },
  {
    aliases: ['singapore', 'tiong bahru', 'orchard', 'marina bay', 'dempsey'],
    label: 'Tiong Bahru, Singapore',
    city: 'Singapore',
    country: 'Singapore',
    lat: 1.286,
    lng: 103.8327,
  },
  {
    aliases: [
      'kuala lumpur',
      'kl',
      'bukit bintang',
      'bangsar',
      'klcc',
      'petaling street',
      'damansara',
    ],
    label: 'Bukit Bintang, Kuala Lumpur',
    city: 'Kuala Lumpur',
    country: 'Malaysia',
    lat: 3.1466,
    lng: 101.7115,
  },
  {
    aliases: ['seoul', 'seongsu', 'hongdae', 'hannam', 'itaewon', 'gangnam'],
    label: 'Seongsu, Seoul',
    city: 'Seoul',
    country: 'South Korea',
    lat: 37.5446,
    lng: 127.0559,
  },
  {
    aliases: ['taipei', 'daan', 'zhongshan', 'xinyi'],
    label: 'Zhongshan, Taipei',
    city: 'Taipei',
    country: 'Taiwan',
    lat: 25.0528,
    lng: 121.5206,
  },
  {
    aliases: ['bangkok', 'thonglor', 'ekkamai', 'sukhumvit', 'siam'],
    label: 'Thonglor, Bangkok',
    city: 'Bangkok',
    country: 'Thailand',
    lat: 13.7327,
    lng: 100.5825,
  },
  {
    aliases: ['paris', 'le marais', 'saint-germain', 'montmartre'],
    label: 'Le Marais, Paris',
    city: 'Paris',
    country: 'France',
    lat: 48.8588,
    lng: 2.3614,
  },
  {
    aliases: ['soho', 'west village', 'manhattan', 'nyc', 'new york'],
    label: 'SoHo, New York',
    city: 'New York',
    country: 'United States',
    lat: 40.7233,
    lng: -74.003,
  },
  {
    aliases: ['brooklyn', 'williamsburg'],
    label: 'Williamsburg, Brooklyn',
    city: 'New York',
    country: 'United States',
    lat: 40.7081,
    lng: -73.9571,
  },
  {
    aliases: ['san francisco', 'mission', 'hayes valley'],
    label: 'Hayes Valley, SF',
    city: 'San Francisco',
    country: 'United States',
    lat: 37.7764,
    lng: -122.4242,
  },
  {
    aliases: ['london', 'covent garden', 'shoreditch', 'soho london'],
    label: 'Covent Garden, London',
    city: 'London',
    country: 'United Kingdom',
    lat: 51.5117,
    lng: -0.124,
  },
  {
    aliases: ['melbourne', 'fitzroy', 'cbd melbourne'],
    label: 'Fitzroy, Melbourne',
    city: 'Melbourne',
    country: 'Australia',
    lat: 37.7984 * -1,
    lng: 144.9786,
  },
];

const FOOD_IMAGES: Record<PlaceCategory, string> = {
  matcha: '/images/foods/matcha.jpg',
  dessert: '/images/foods/matcha.jpg',
  ramen: '/images/foods/ramen.jpg',
  pasta: '/images/foods/pasta.jpg',
  fusion: '/images/foods/pasta.jpg',
  bistro: '/images/foods/bistro.jpg',
  rooftop: '/images/foods/bistro.jpg',
  brunch: '/images/foods/bistro.jpg',
};

const ALL_SOCIAL_SOURCES: SocialSourceKey[] = [
  'maps',
  'xhs',
  'tiktok',
  'instagram',
  'facebook',
];

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function stripEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Great-circle Haversine distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Estimates a gentle walking duration in minutes from a Haversine distance.
 */
export function estimateWalkMins(distanceKm: number): number {
  const streetKm = distanceKm * 1.22;
  const mins = Math.round((streetKm / WALKING_SPEED_KMH) * 60);
  return Math.max(3, mins);
}

/**
 * Computes the spherical geographic midpoint between Person A and Person B.
 */
export function computeMidpoint(
  personA: { label: string; lat: number; lng: number },
  personB: { label: string; lat: number; lng: number },
  label = 'Halfway for us',
): MidpointInfo {
  const lat1 = toRadians(personA.lat);
  const lng1 = toRadians(personA.lng);
  const lat2 = toRadians(personB.lat);
  const lng2 = toRadians(personB.lng);

  const x1 = Math.cos(lat1) * Math.cos(lng1);
  const y1 = Math.cos(lat1) * Math.sin(lng1);
  const z1 = Math.sin(lat1);

  const x2 = Math.cos(lat2) * Math.cos(lng2);
  const y2 = Math.cos(lat2) * Math.sin(lng2);
  const z2 = Math.sin(lat2);

  const x = (x1 + x2) / 2;
  const y = (y1 + y2) / 2;
  const z = (z1 + z2) / 2;

  const hyp = Math.sqrt(x * x + y * y);
  const midLat = Number(toDegrees(Math.atan2(z, hyp)).toFixed(6));
  const midLng = Number(toDegrees(Math.atan2(y, x)).toFixed(6));

  const distA = haversineDistanceKm(personA, { lat: midLat, lng: midLng });
  const distB = haversineDistanceKm(personB, { lat: midLat, lng: midLng });
  const avgDistKm = (distA + distB) / 2;

  return {
    lat: midLat,
    lng: midLng,
    label,
    walkMins: estimateWalkMins(avgDistKm),
    personA: { ...personA },
    personB: { ...personB },
  };
}

/**
 * Builds a clean localized MidpointInfo centered around a single area coordinate.
 */
export function createMidpointAroundArea(
  lat: number,
  lng: number,
  areaLabel: string,
  personAName = 'You',
  personBName = 'Maya',
): MidpointInfo {
  const shortArea = areaLabel.split(',')[0].trim() || 'Our Area';
  const personA = {
    label: personAName,
    lat: Number((lat - 0.0024).toFixed(6)),
    lng: Number((lng - 0.0048).toFixed(6)),
  };
  const personB = {
    label: personBName,
    lat: Number((lat + 0.0024).toFixed(6)),
    lng: Number((lng + 0.0048).toFixed(6)),
  };
  return computeMidpoint(personA, personB, `Halfway · ${shortArea}`);
}

function lookupFallbackLocation(query: string): GeocodedLocation | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  for (const item of FALLBACK_LOCATIONS) {
    if (
      item.aliases.some(
        (alias) => normalized.includes(alias) || alias.includes(normalized),
      )
    ) {
      return {
        label: item.label,
        city: item.city,
        country: item.country,
        lat: item.lat,
        lng: item.lng,
        source: 'fallback',
      };
    }
  }
  return null;
}

function findNearestFallbackByCoords(
  lat: number,
  lng: number,
  maxKm = 30,
): GeocodedLocation | null {
  let best: (typeof FALLBACK_LOCATIONS)[number] | null = null;
  let bestDist = Infinity;
  for (const item of FALLBACK_LOCATIONS) {
    const dist = haversineDistanceKm({ lat, lng }, item);
    if (dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }
  if (best && bestDist <= maxKm) {
    return {
      label: best.label,
      city: best.city,
      country: best.country,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'fallback',
    };
  }
  return null;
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

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Searches free OpenStreetMap Photon API with Nominatim & local fallback.
 */
export async function searchLocations(
  query: string,
  limit = 5,
  bias?: LatLng,
  timeoutMs = 3500,
): Promise<GeocodedLocation[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // 1. Try OpenStreetMap Photon (free, CORS-friendly, no API key required)
  try {
    const params = new URLSearchParams({
      q: trimmed,
      limit: String(Math.max(1, Math.min(limit, 8))),
    });
    if (bias) {
      params.set('lat', String(bias.lat));
      params.set('lon', String(bias.lng));
    }

    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?${params.toString()}`,
      timeoutMs,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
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
          props.name || props.district || props.suburb || props.city || trimmed;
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

      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Offline, blocked, or timed out — continue to fallback
  }

  // 2. Graceful fallback to Nominatim OpenStreetMap lookup
  try {
    const params = new URLSearchParams({
      q: trimmed,
      format: 'jsonv2',
      limit: String(Math.max(1, Math.min(limit, 5))),
    });
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      timeoutMs,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
      const rows = (await res.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
      }>;
      if (Array.isArray(rows) && rows.length > 0) {
        const parsed: GeocodedLocation[] = rows
          .map((row): GeocodedLocation | null => {
            const lat = Number(row.lat);
            const lng = Number(row.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const parts = (row.display_name || trimmed)
              .split(',')
              .map((p) => stripEmojis(p.trim()))
              .filter(Boolean);
            return {
              label: parts.slice(0, 2).join(', ') || trimmed,
              city: parts[1] || parts[0] || trimmed,
              country: parts[parts.length - 1] || '',
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              source: 'nominatim',
            };
          })
          .filter((item): item is GeocodedLocation => item !== null);

        if (parsed.length > 0) return parsed;
      }
    }
  } catch {
    // Offline or timed out — fall back to curated dictionary
  }

  // 3. Curated offline fallback dictionary
  const fallback = lookupFallbackLocation(trimmed);
  return fallback ? [fallback] : [];
}

/**
 * Resolves a single location query to coordinates with graceful fallback.
 */
export async function geocodeLocation(
  query: string,
  bias?: LatLng,
): Promise<GeocodedLocation | null> {
  const results = await searchLocations(query, 1, bias);
  return results[0] ?? null;
}

/**
 * Reverse geocodes `(lat, lng)` to a human-readable neighborhood/city label
 * using OpenStreetMap Photon reverse with Nominatim and offline fallbacks.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  timeoutMs = 3500,
): Promise<GeocodedLocation> {
  // 1. OpenStreetMap Photon reverse
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      timeoutMs,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const first = data.features?.[0]?.properties;
      if (first) {
        const area =
          first.district ||
          first.suburb ||
          first.name ||
          first.street ||
          first.city;
        const city = first.city || first.county || first.state || '';
        const country = first.country || '';
        if (area || city) {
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
        }
      }
    }
  } catch {
    // Continue to Nominatim reverse fallback
  }

  // 2. OpenStreetMap Nominatim reverse fallback
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
      timeoutMs,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
      const data = (await res.json()) as {
        name?: string;
        display_name?: string;
        address?: {
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          city_district?: string;
          city?: string;
          town?: string;
          state?: string;
          country?: string;
        };
      };

      const addr = data.address ?? {};
      const area =
        addr.neighbourhood ||
        addr.suburb ||
        addr.quarter ||
        addr.city_district ||
        data.name;
      const city = addr.city || addr.town || addr.state || '';
      const country = addr.country || '';
      if (area || city) {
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
          source: 'nominatim',
        };
      }
    }
  } catch {
    // Continue to nearest offline fallback
  }

  // 3. Offline coordinate fallback
  const nearest = findNearestFallbackByCoords(lat, lng, 35);
  if (nearest) {
    return nearest;
  }

  return {
    label: `Local Area (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
    city: 'Local Area',
    country: '',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    source: 'fallback',
  };
}

/**
 * Non-intrusively inspects current browser geolocation permission state if supported.
 */
export async function checkGeolocationPermission(): Promise<
  'granted' | 'prompt' | 'denied' | 'unsupported'
> {
  if (
    typeof navigator === 'undefined' ||
    !('geolocation' in navigator)
  ) {
    return 'unsupported';
  }
  if (!navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return 'prompt';
  }
}

/**
 * Wraps `navigator.geolocation.getCurrentPosition` (5s timeout) + `reverseGeocode`,
 * falling back gracefully to Nakameguro if geolocation is denied or unavailable.
 */
export async function detectUserLocation(): Promise<DetectedUserLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { ...DEFAULT_FALLBACK_LOCATION };
  }

  try {
    const position = await new Promise<GeolocationPosition>(
      (resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 5000,
          maximumAge: 180000,
        });
      },
    );

    const lat = Number(position.coords.latitude.toFixed(6));
    const lng = Number(position.coords.longitude.toFixed(6));
    const rev = await reverseGeocode(lat, lng);

    return {
      label: rev.label,
      city: rev.city,
      country: rev.country,
      lat,
      lng,
      source: 'gps',
    };
  } catch {
    return { ...DEFAULT_FALLBACK_LOCATION };
  }
}

/**
 * Geocodes two neighborhood/station names and computes a live couple midpoint.
 * Gracefully falls back to DEFAULT_MIDPOINT coordinates if either side is empty or offline.
 */
export async function resolveMidpointFromNames(
  locationA?: string,
  locationB?: string,
  personAName = 'You',
  personBName = 'Maya',
): Promise<MidpointInfo> {
  const cleanA = locationA?.trim() ?? '';
  const cleanB = locationB?.trim() ?? '';

  if (!cleanA && !cleanB) {
    return {
      ...DEFAULT_MIDPOINT,
      personA: { ...DEFAULT_MIDPOINT.personA, label: personAName },
      personB: { ...DEFAULT_MIDPOINT.personB, label: personBName },
    };
  }

  const [geoA, geoB] = await Promise.all([
    cleanA ? geocodeLocation(cleanA, DEFAULT_MIDPOINT) : Promise.resolve(null),
    cleanB ? geocodeLocation(cleanB, DEFAULT_MIDPOINT) : Promise.resolve(null),
  ]);

  const pointA = geoA
    ? { label: `${personAName} (${geoA.label})`, lat: geoA.lat, lng: geoA.lng }
    : { ...DEFAULT_MIDPOINT.personA, label: personAName };

  const pointB = geoB
    ? { label: `${personBName} (${geoB.label})`, lat: geoB.lat, lng: geoB.lng }
    : { ...DEFAULT_MIDPOINT.personB, label: personBName };

  const midLabel =
    geoA && geoB
      ? `Halfway · ${geoA.label.split(',')[0]} & ${geoB.label.split(',')[0]}`
      : 'Halfway for us';

  return computeMidpoint(pointA, pointB, midLabel);
}

// ---------------------------------------------------------------------------
// Free OpenStreetMap Overpass API Nearby Dining Discovery + Localized Fallback
// ---------------------------------------------------------------------------

interface OverpassElement {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string | undefined>;
}

const CATEGORY_CYCLE: PlaceCategory[] = [
  'matcha',
  'ramen',
  'pasta',
  'rooftop',
  'brunch',
  'fusion',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function inferPlaceCategory(
  name: string,
  cuisine: string,
  amenity: string,
  fallbackIndex: number,
): PlaceCategory {
  const combined = `${name} ${cuisine} ${amenity}`.toLowerCase();
  if (/matcha|tea|kissaten|cha\b|hojicha/.test(combined)) return 'matcha';
  if (/ramen|noodle|udon|soba|gyoza|izakaya/.test(combined)) return 'ramen';
  if (/italian|pasta|pizza|trattoria|osteria/.test(combined)) return 'pasta';
  if (/thai|asian|fusion|vietnamese|korean|spicy|curry/.test(combined)) return 'fusion';
  if (/bakery|patisserie|dessert|cake|ice_cream|sweet|parfait|gelato/.test(combined)) {
    return 'dessert';
  }
  if (/bar|rooftop|terrace|wine|lounge|bistro/.test(combined)) return 'rooftop';
  if (/cafe|coffee|brunch|breakfast|pancake/.test(combined)) {
    return fallbackIndex % 2 === 0 ? 'matcha' : 'brunch';
  }
  return CATEGORY_CYCLE[fallbackIndex % CATEGORY_CYCLE.length];
}

function defaultSpecialtiesForCategory(category: PlaceCategory): string[] {
  switch (category) {
    case 'matcha':
      return ['Ceremonial Matcha Latte', 'Hojicha Cream Roll', 'Seasonal Fruit Tart'];
    case 'dessert':
      return ['Artisan Layered Parfait', 'Pistachio Choux', 'Warm Earl Grey Pot'];
    case 'ramen':
      return ['Slow-Simmered Signature Broth', 'Handmade Springy Noodles', 'Crispy Pan Gyoza'];
    case 'pasta':
      return ['Handmade Ribbon Pasta', 'Truffle Burrata Starter', 'House Tiramisu'];
    case 'fusion':
      return ['Chili-Basil Sharing Noodles', 'Creamy Burrata Small Plate', 'Citrus Botanical Spritz'];
    case 'rooftop':
      return ['Charred Seasonal Small Plates', 'Warm Brioche & Herb Butter', 'Twilight Botanical Spritz'];
    case 'brunch':
      return ['Fluffy Ricotta Pancakes', 'Brioche Soft-Scrambled Eggs', 'Honey Oat Cortado'];
    case 'bistro':
    default:
      return ['Chef Tasting Plate for Two', 'Herb Roasted Signatures', 'Warm Tartine'];
  }
}

function defaultVibesForCategory(category: PlaceCategory): string[] {
  switch (category) {
    case 'matcha':
    case 'dessert':
      return ['Quiet booths', 'Afternoon date', 'Soft daylight', 'Dessert stroll'];
    case 'ramen':
      return ['Cozy counter', 'Comfort bowl', 'Under $25', 'Unhurried vibe'];
    case 'pasta':
    case 'fusion':
      return ['Candlelit table', 'Great to share', 'Date night', 'Warm service'];
    case 'rooftop':
    case 'bistro':
      return ['Romantic evening', 'Warm lighting', 'Quiet conversation', 'Two-tops'];
    case 'brunch':
    default:
      return ['Sunlit room', 'Weekend brunch', 'Walk-in friendly', 'Relaxed pace'];
  }
}

function defaultQuoteForCategory(
  name: string,
  neighborhood: string,
  category: PlaceCategory,
): string {
  switch (category) {
    case 'matcha':
    case 'dessert':
      return `Unhurried ${neighborhood} tea and pastry corner loved for whisked pours and quiet two-person seating.`;
    case 'ramen':
      return `Aromatic, deeply comforting bowls at ${name} with warm wood accents and easy conversation.`;
    case 'pasta':
      return `Freshly rolled pasta ribbons and warm candlelight tucked right inside ${neighborhood}.`;
    case 'fusion':
      return `Playful sweet-and-savory sharing plates built for couples splitting two cravings in ${neighborhood}.`;
    case 'rooftop':
    case 'bistro':
      return `Intimate evening lighting, thoughtful small plates, and lingering date-night charm in ${neighborhood}.`;
    case 'brunch':
    default:
      return `Airy morning light, artisan coffee, and comforting brunch plates near the heart of ${neighborhood}.`;
  }
}

function buildSocialProofsForSpot(
  name: string,
  neighborhood: string,
  lat: number,
  lng: number,
  rating: number,
  reviewCount: number,
  specialty: string,
  hash: number,
): Record<SocialSourceKey, SocialProof> {
  const xhsSaves = 420 + (hash % 1700);
  const tiktokViews = 38 + (hash % 160);
  const igTags = 510 + (hash % 2200);

  return {
    maps: {
      label: `${rating} stars · ${reviewCount} reviews`,
      snippet: `Verified local favorite in ${neighborhood} praised for ${specialty.toLowerCase()} and welcoming two-tops.`,
      url: `https://maps.google.com/?q=${lat},${lng}`,
    },
    xhs: {
      label: `${(xhsSaves / 1000).toFixed(1)}k saves on XHS`,
      snippet: `Frequently bookmarked in ${neighborhood} couple guides for aesthetic plating and calm seating.`,
      url: `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(`${name} ${neighborhood}`)}`,
    },
    tiktok: {
      label: `${tiktokViews}k views · Local reel`,
      snippet: `Short neighborhood food reels highlight ${specialty.toLowerCase()} without tourist traps.`,
      url: `https://www.tiktok.com/search?q=${encodeURIComponent(`${name} ${neighborhood}`)}`,
    },
    instagram: {
      label: `${(igTags / 1000).toFixed(1)}k tags · Cozy light`,
      snippet: `Warm interior tones and photogenic tabletop details at ${name}.`,
      url: `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(name)}`,
    },
    facebook: {
      label: `${SOCIAL_SOURCE_META.facebook.shortName} local pick`,
      snippet: `Recommended in ${neighborhood} dining threads for consistent quality and friendly staff.`,
      url: `https://www.facebook.com/search/top/?q=${encodeURIComponent(`${name} ${neighborhood}`)}`,
    },
  };
}

function parseCleanClosingHour(
  openingHours: string | undefined,
  category: PlaceCategory,
): string {
  if (openingHours) {
    const match = openingHours.match(/-(\d{2}:\d{2})/);
    if (match && match[1]) {
      return match[1];
    }
  }
  if (category === 'brunch') return '18:00';
  if (category === 'matcha' || category === 'dessert') return '21:00';
  if (category === 'rooftop') return '23:30';
  return '22:30';
}

function synthesizeLocalizedFallbackPlaces(
  lat: number,
  lng: number,
  areaLabel: string,
): Place[] {
  // If we are right around Nakameguro / Daikanyama / Ebisu, return authentic seed spots
  const distToSeedCenter = haversineDistanceKm(
    { lat, lng },
    { lat: DEFAULT_MIDPOINT.lat, lng: DEFAULT_MIDPOINT.lng },
  );
  if (distToSeedCenter <= 2.2) {
    return SEED_PLACES.map((spot) => ({
      ...spot,
      walkMins: estimateWalkMins(
        haversineDistanceKm({ lat, lng }, { lat: spot.lat, lng: spot.lng }),
      ),
    }));
  }

  const parts = areaLabel
    .split(',')
    .map((p) => stripEmojis(p.trim()))
    .filter(Boolean);
  const neighborhood = parts[0] || 'Central District';
  const city = parts[1] || parts[0] || 'City';
  const slugBase = neighborhood
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 20) || 'local';

  const templates: Array<{
    suffix: string;
    name: string;
    category: PlaceCategory;
    dLat: number;
    dLng: number;
    rating: number;
    priceLevel: '$' | '$$' | '$$$';
    matchScore: number;
    consensusCount: number;
  }> = [
    {
      suffix: 'matcha-salon',
      name: `Atelier Matcha ${neighborhood}`,
      category: 'matcha',
      dLat: 0.0022,
      dLng: -0.0026,
      rating: 4.9,
      priceLevel: '$$',
      matchScore: 97,
      consensusCount: 5,
    },
    {
      suffix: 'noodle-bar',
      name: `${neighborhood} Broth & Noodle Room`,
      category: 'ramen',
      dLat: -0.0021,
      dLng: 0.0029,
      rating: 4.8,
      priceLevel: '$$',
      matchScore: 95,
      consensusCount: 4,
    },
    {
      suffix: 'pasta-table',
      name: `Osteria Luce ${neighborhood}`,
      category: 'fusion',
      dLat: 0.0031,
      dLng: 0.0024,
      rating: 4.8,
      priceLevel: '$$',
      matchScore: 96,
      consensusCount: 5,
    },
    {
      suffix: 'garden-terrace',
      name: `Lantern Terrace ${neighborhood}`,
      category: 'rooftop',
      dLat: -0.0028,
      dLng: -0.0023,
      rating: 4.9,
      priceLevel: '$$$',
      matchScore: 94,
      consensusCount: 4,
    },
  ];

  return templates.map((tpl, idx) => {
    const spotLat = Number((lat + tpl.dLat).toFixed(6));
    const spotLng = Number((lng + tpl.dLng).toFixed(6));
    const hash = hashString(`${tpl.name}-${spotLat}-${spotLng}`);
    const reviewCount = 340 + (hash % 520);
    const specialties = defaultSpecialtiesForCategory(tpl.category);
    const walkMins = estimateWalkMins(
      haversineDistanceKm({ lat, lng }, { lat: spotLat, lng: spotLng }),
    );

    return {
      id: `area-${slugBase}-${tpl.suffix}-${idx + 1}`,
      name: tpl.name,
      neighborhood,
      city,
      address: `${12 + idx * 7} ${neighborhood}, ${city}`,
      lat: spotLat,
      lng: spotLng,
      rating: tpl.rating,
      reviewCount,
      priceLevel: tpl.priceLevel,
      walkMins,
      openUntil: parseCleanClosingHour(undefined, tpl.category),
      category: tpl.category,
      image: FOOD_IMAGES[tpl.category],
      quote: defaultQuoteForCategory(tpl.name, neighborhood, tpl.category),
      specialties,
      vibeTags: defaultVibesForCategory(tpl.category),
      matchScore: tpl.matchScore,
      consensusCount: tpl.consensusCount,
      socialProofs: buildSocialProofsForSpot(
        tpl.name,
        neighborhood,
        spotLat,
        spotLng,
        tpl.rating,
        reviewCount,
        specialties[0],
        hash,
      ),
    };
  });
}

/**
 * Queries the free OpenStreetMap Overpass API (strict 4s timeout) for real nearby
 * restaurants, cafes, bakeries, and bars within ~1.4 km around `(lat, lng)`,
 * mapping up to 6 real places into full `Place` objects with graceful fallback.
 */
export async function fetchNearbyDiningPlaces(
  lat: number,
  lng: number,
  areaLabel: string,
): Promise<Place[]> {
  const parts = areaLabel
    .split(',')
    .map((p) => stripEmojis(p.trim()))
    .filter(Boolean);
  const neighborhood = parts[0] || 'Neighborhood';
  const city = parts[1] || parts[0] || 'City';

  const overpassQuery = `[out:json][timeout:4];(node["amenity"~"^(restaurant|cafe|bakery|bar)$"]["name"](around:1400,${lat.toFixed(5)},${lng.toFixed(5)});way["amenity"~"^(restaurant|cafe|bakery|bar)$"]["name"](around:1400,${lat.toFixed(5)},${lng.toFixed(5)}););out center 28;`;

  try {
    const response = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      4000,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      },
    );

    if (response.ok) {
      const payload = (await response.json()) as {
        elements?: OverpassElement[];
      };
      const elements = Array.isArray(payload.elements) ? payload.elements : [];

      const seenNames = new Set<string>();
      const scoredCandidates: Array<{
        el: OverpassElement;
        elLat: number;
        elLng: number;
        name: string;
        richness: number;
      }> = [];

      for (const el of elements) {
        const rawName = el.tags?.['name:en'] || el.tags?.name || '';
        const cleanName = stripEmojis(rawName);
        if (!cleanName || cleanName.length < 2 || cleanName.length > 48) {
          continue;
        }
        const normKey = cleanName.toLowerCase();
        if (seenNames.has(normKey)) continue;

        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (
          typeof elLat !== 'number' ||
          typeof elLng !== 'number' ||
          !Number.isFinite(elLat) ||
          !Number.isFinite(elLng)
        ) {
          continue;
        }

        seenNames.add(normKey);

        let richness = 1;
        if (el.tags?.cuisine) richness += 3;
        if (el.tags?.opening_hours) richness += 2;
        if (el.tags?.['addr:street'] || el.tags?.['addr:full']) richness += 2;
        if (el.tags?.website || el.tags?.['contact:instagram']) richness += 2;

        const distKm = haversineDistanceKm(
          { lat, lng },
          { lat: elLat, lng: elLng },
        );
        richness += Math.max(0, 2 - distKm);

        scoredCandidates.push({
          el,
          elLat,
          elLng,
          name: cleanName,
          richness,
        });
      }

      scoredCandidates.sort((a, b) => b.richness - a.richness);
      const topElements = scoredCandidates.slice(0, 6);

      if (topElements.length >= 2) {
        return topElements.map((item, idx) => {
          const tags = item.el.tags ?? {};
          const cuisineRaw = (tags.cuisine || '').replace(/[;_]/g, ', ');
          const amenityRaw = tags.amenity || 'restaurant';
          const category = inferPlaceCategory(
            item.name,
            cuisineRaw,
            amenityRaw,
            idx,
          );
          const hash = hashString(`${item.el.id}-${item.name}`);
          const rating = Number((4.6 + (hash % 4) * 0.1).toFixed(1));
          const reviewCount = 190 + (hash % 740);
          const priceOptions: Array<'$' | '$$' | '$$$'> = ['$', '$$', '$$', '$$$'];
          const priceLevel =
            category === 'rooftop'
              ? '$$$'
              : priceOptions[hash % priceOptions.length];
          const matchScore = Math.min(98, Math.max(90, 98 - idx * 2));
          const consensusCount = idx < 3 ? 5 : 4;

          const street = tags['addr:street']
            ? `${tags['addr:housenumber'] ? `${tags['addr:housenumber']} ` : ''}${tags['addr:street']}`
            : '';
          const subArea =
            stripEmojis(
              tags['addr:suburb'] ||
                tags['addr:quarter'] ||
                tags['addr:district'] ||
                neighborhood,
            ) || neighborhood;
          const spotCity =
            stripEmojis(tags['addr:city'] || city) || city;
          const address = stripEmojis(
            tags['addr:full'] ||
              (street ? `${street}, ${subArea}, ${spotCity}` : `${subArea}, ${spotCity}`),
          );

          const baseSpecialties = defaultSpecialtiesForCategory(category);
          const cuisineTokens = cuisineRaw
            .split(',')
            .map((c) => stripEmojis(c.trim()))
            .filter((c) => c.length >= 3);
          const specialties =
            cuisineTokens.length > 0
              ? [
                  `${cuisineTokens[0].charAt(0).toUpperCase()}${cuisineTokens[0].slice(1)} House Signature`,
                  baseSpecialties[1],
                  baseSpecialties[2],
                ]
              : baseSpecialties;

          const spotLat = Number(item.elLat.toFixed(6));
          const spotLng = Number(item.elLng.toFixed(6));
          const walkMins = estimateWalkMins(
            haversineDistanceKm({ lat, lng }, { lat: spotLat, lng: spotLng }),
          );

          return {
            id: `osm-${item.el.id}`,
            name: item.name,
            neighborhood: subArea,
            city: spotCity,
            address,
            lat: spotLat,
            lng: spotLng,
            rating,
            reviewCount,
            priceLevel,
            walkMins,
            openUntil: parseCleanClosingHour(tags.opening_hours, category),
            category,
            image: FOOD_IMAGES[category],
            quote: tags.description
              ? stripEmojis(tags.description).slice(0, 130)
              : defaultQuoteForCategory(item.name, subArea, category),
            specialties,
            vibeTags: defaultVibesForCategory(category),
            matchScore,
            consensusCount,
            socialProofs: buildSocialProofsForSpot(
              item.name,
              subArea,
              spotLat,
              spotLng,
              rating,
              reviewCount,
              specialties[0],
              hash,
            ),
          };
        });
      }
    }
  } catch {
    // Overpass timed out or unreachable — fall back gracefully
  }

  return synthesizeLocalizedFallbackPlaces(lat, lng, areaLabel);
}
