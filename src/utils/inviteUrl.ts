import type { DateInvitePayload, Place, TableRoomPayload } from '../types';

/**
 * UTF-8 safe Base64URL encoder (works with CJK, accented characters, etc.).
 */
export function encodeBase64Url(value: unknown): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * UTF-8 safe Base64URL decoder. Returns null if token is malformed.
 */
export function decodeBase64Url<T>(token: string): T | null {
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
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function getBaseOriginUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return 'https://youandme.app/';
}

export function buildInviteShareUrl(payload: DateInvitePayload, baseUrl?: string): string {
  const token = encodeBase64Url(payload);
  const base = (baseUrl ?? getBaseOriginUrl()).split('?')[0];
  return `${base}?invite=${token}`;
}

export function parseInviteFromSearch(search: string): DateInvitePayload | null {
  const params = new URLSearchParams(search);
  const token = params.get('invite');
  if (!token) return null;
  const decoded = decodeBase64Url<DateInvitePayload>(token);
  if (!decoded || typeof decoded.venueName !== 'string') return null;
  return decoded;
}

export function buildTableShareUrl(payload: TableRoomPayload, baseUrl?: string): string {
  const token = encodeBase64Url(payload);
  const base = (baseUrl ?? getBaseOriginUrl()).split('?')[0];
  return `${base}?table=${token}`;
}

export function parseTableFromSearch(search: string): TableRoomPayload | null {
  const params = new URLSearchParams(search);
  const token = params.get('table');
  if (!token) return null;
  const decoded = decodeBase64Url<TableRoomPayload>(token);
  if (!decoded || typeof decoded.slug !== 'string') return null;
  return decoded;
}

export function buildAppleMapsUrl(venueName: string, lat: number, lng: number): string {
  const params = new URLSearchParams({
    q: venueName,
    ll: `${lat.toFixed(6)},${lng.toFixed(6)}`,
  });
  return `https://maps.apple.com/?${params.toString()}`;
}

export function buildGoogleMapsUrl(venueName: string, lat: number, lng: number): string {
  const params = new URLSearchParams({
    api: '1',
    query: `${venueName} ${lat.toFixed(6)},${lng.toFixed(6)}`,
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function buildGoogleDirectionsUrl(
  place: Pick<Place, 'lat' | 'lng' | 'name'>,
): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`;
}

export function buildAppleDirectionsUrl(
  place: Pick<Place, 'lat' | 'lng' | 'name'>,
): string {
  return `https://maps.apple.com/?daddr=${place.lat},${place.lng}&q=${encodeURIComponent(place.name)}`;
}

export function buildWazeDirectionsUrl(
  place: Pick<Place, 'lat' | 'lng'>,
): string {
  return `https://waze.com/ul?ll=${place.lat},${place.lng}&navigate=yes`;
}

export function formatPlaceCoordinates(
  place: Pick<Place, 'lat' | 'lng'>,
): string {
  return `${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`;
}
