import type {
  DateInvitePayload,
  GameDeckKey,
  Place,
  PlaceCategory,
  PlayCardSnapshot,
  PlayerDraftTurn,
  PlaySessionPayload,
  TableRoomPayload,
} from '../types';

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
  return 'https://you-and-me.pages.dev/';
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

// ---------------------------------------------------------------------------
// Ultra-compact (<450B) Base64URL ?play=<token> Async Turn Handoff Codec
// ---------------------------------------------------------------------------

const DECK_INDEX: GameDeckKey[] = [
  'cozy-15',
  'golden-hour',
  'rainy-sanctuary',
  'late-sweet',
  'custom-ai',
];

const CATEGORY_INDEX: PlaceCategory[] = [
  'matcha',
  'ramen',
  'pasta',
  'bistro',
  'dessert',
  'rooftop',
  'brunch',
  'fusion',
];

type PackedTurn = [string, string, string, string];
type PackedCardSnapshot = [string, string, string, number, number, number, number, string?];

interface PackedPlaySession {
  m: 0 | 1;
  d: number;
  a: string;
  la: number;
  ln: number;
  s: number;
  c: string[];
  cs?: PackedCardSnapshot[];
  t1?: PackedTurn;
  t2?: PackedTurn;
  r?: string;
  cl?: string;
  dv?: string;
  s1?: string;
  s2?: string;
}

function packCardSnapshots(
  snapshots?: PlayCardSnapshot[],
): PackedCardSnapshot[] | undefined {
  if (!snapshots || snapshots.length === 0) return undefined;
  return snapshots.slice(0, 5).map((snap) => {
    const catIdx = Math.max(0, CATEGORY_INDEX.indexOf(snap.category));
    const tuple: PackedCardSnapshot = [
      snap.id.slice(0, 32),
      snap.venueName.slice(0, 48),
      snap.neighborhood.slice(0, 32),
      Math.round(snap.lat * 10000) / 10000,
      Math.round(snap.lng * 10000) / 10000,
      catIdx,
      Math.max(0, Math.round(snap.walkMins)),
    ];
    if (snap.subtitle) {
      tuple.push(snap.subtitle.slice(0, 72));
    }
    return tuple;
  });
}

function unpackCardSnapshots(raw: unknown): PlayCardSnapshot[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const parsed: PlayCardSnapshot[] = [];
  for (const item of raw.slice(0, 5)) {
    if (!Array.isArray(item) || item.length < 7) continue;
    const lat = Number(item[3]);
    const lng = Number(item[4]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const catIdx = Number(item[5]);
    const category =
      Number.isInteger(catIdx) && catIdx >= 0 && catIdx < CATEGORY_INDEX.length
        ? CATEGORY_INDEX[catIdx]
        : 'bistro';
    const walkRaw = Number(item[6]);
    const walkMins = Number.isFinite(walkRaw) ? Math.max(0, Math.round(walkRaw)) : 10;
    const snapshot: PlayCardSnapshot = {
      id: String(item[0] ?? ''),
      venueName: String(item[1] ?? ''),
      neighborhood: String(item[2] ?? ''),
      lat,
      lng,
      category,
      walkMins,
    };
    if (typeof item[7] === 'string' && item[7]) {
      snapshot.subtitle = item[7];
    }
    if (snapshot.venueName) {
      parsed.push(snapshot);
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

function packTurn(turn?: PlayerDraftTurn): PackedTurn | undefined {
  if (!turn) return undefined;
  return [
    turn.playerName.slice(0, 20),
    turn.doubleHeartId.slice(0, 32),
    turn.goldenVetoId.slice(0, 32),
    turn.plotTwistId.slice(0, 32),
  ];
}

function unpackTurn(raw: unknown): PlayerDraftTurn | undefined {
  if (!Array.isArray(raw) || raw.length < 4) return undefined;
  return {
    playerName: String(raw[0] ?? 'Partner'),
    doubleHeartId: String(raw[1] ?? ''),
    goldenVetoId: String(raw[2] ?? ''),
    plotTwistId: String(raw[3] ?? ''),
  };
}

/**
 * Encodes a couple game session into a compact (<450B typical) Base64URL `?play=` link
 * for zero-signup async Turn-1 -> Turn-2 handoff over iMessage or WhatsApp.
 */
export function buildPlayShareUrl(
  payload: PlaySessionPayload,
  baseOrigin?: string,
): string {
  const deckIdx = Math.max(0, DECK_INDEX.indexOf(payload.deck));
  const packed: PackedPlaySession = {
    m: payload.mode === 'surprise' ? 1 : 0,
    d: deckIdx,
    a: payload.areaLabel.slice(0, 32),
    la: Math.round(payload.lat * 10000) / 10000,
    ln: Math.round(payload.lng * 10000) / 10000,
    s: Math.round(payload.seed),
    c: payload.cardIds.slice(0, 5),
  };

  const cs = packCardSnapshots(payload.cardSnapshots);
  if (cs) packed.cs = cs;
  const t1 = packTurn(payload.turn1);
  if (t1) packed.t1 = t1;
  const t2 = packTurn(payload.turn2);
  if (t2) packed.t2 = t2;
  if (payload.roomId) packed.r = payload.roomId.slice(0, 28);
  if (payload.mysteryClue) packed.cl = payload.mysteryClue.slice(0, 80);
  if (payload.dressVibe) packed.dv = payload.dressVibe.slice(0, 40);
  if (payload.stop1Name) packed.s1 = payload.stop1Name.slice(0, 40);
  if (payload.stop2Clue) packed.s2 = payload.stop2Clue.slice(0, 72);

  const token = encodeBase64Url(packed);
  const base = (baseOrigin ?? getBaseOriginUrl()).split('?')[0];
  return `${base}?play=${token}`;
}

/**
 * Decodes a `?play=<token>` query string back into a full `PlaySessionPayload`.
 */
export function parsePlayFromSearch(search: string): PlaySessionPayload | null {
  const params = new URLSearchParams(search);
  const token = params.get('play');
  if (!token) return null;

  const raw = decodeBase64Url<Record<string, unknown>>(token);
  if (!raw || typeof raw !== 'object') return null;

  // Compact packed representation
  if (typeof raw.m === 'number' && typeof raw.la === 'number' && typeof raw.ln === 'number') {
    const deck = DECK_INDEX[Number(raw.d) || 0] ?? 'cozy-15';
    const cardIds = Array.isArray(raw.c)
      ? raw.c.map((item) => String(item)).filter(Boolean)
      : [];
    const cardSnapshots = unpackCardSnapshots(raw.cs);
    return {
      mode: raw.m === 1 ? 'surprise' : 'draft',
      deck,
      areaLabel: typeof raw.a === 'string' && raw.a ? raw.a : 'Your Area',
      lat: raw.la,
      lng: raw.ln,
      seed: typeof raw.s === 'number' && Number.isFinite(raw.s) ? raw.s : 1,
      cardIds,
      ...(cardSnapshots ? { cardSnapshots } : {}),
      turn1: unpackTurn(raw.t1),
      turn2: unpackTurn(raw.t2),
      roomId: typeof raw.r === 'string' ? raw.r : undefined,
      mysteryClue: typeof raw.cl === 'string' ? raw.cl : undefined,
      dressVibe: typeof raw.dv === 'string' ? raw.dv : undefined,
      stop1Name: typeof raw.s1 === 'string' ? raw.s1 : undefined,
      stop2Clue: typeof raw.s2 === 'string' ? raw.s2 : undefined,
    };
  }

  // Fallback for uncompressed payloads
  if (
    (raw.mode === 'draft' || raw.mode === 'surprise') &&
    typeof raw.lat === 'number' &&
    typeof raw.lng === 'number'
  ) {
    return raw as unknown as PlaySessionPayload;
  }

  return null;
}
