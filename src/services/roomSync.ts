import {
  deleteApp,
  getApps,
  initializeApp,
  type FirebaseApp,
} from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import type {
  ChatMessage,
  DateThread,
  MidpointInfo,
  Place,
  RsvpMeta,
} from '../types';
import {
  loadFirebaseConfig,
  type FirebaseWebConfig,
} from './storage';

export type SyncMode = 'firebase' | 'broadcast';

export interface RoomLocation {
  label: string;
  city: string;
  lat: number;
  lng: number;
  country?: string;
  source?: string;
}

export interface RoomStateSnapshot {
  roomId: string;
  roomCode: string;
  hostName: string;
  threadTitle: string;
  allowGuestAiPrompts: boolean;
  activePlaceIds: string[];
  selectedPlaceId?: string;
  places: Place[];
  midpoint?: MidpointInfo;
  activeLocation?: RoomLocation;
  messages: ChatMessage[];
  participants: string[];
  updatedAt: number;
}

export interface RoomMapPatch {
  selectedPlaceId?: string | null;
  activePlaceIds?: string[];
  places?: Place[];
  midpoint?: MidpointInfo | null;
  activeLocation?: RoomLocation | null;
  threadTitle?: string;
}

export interface FirestoreRoomCreateInput {
  roomCode: string;
  threadTitle: string;
  hostUid: string;
  allowGuestAiPrompts?: boolean;
  activePlaceIds?: string[];
  partnerName?: string | null;
  selectedPlaceId?: string | null;
  activeLocation?: RoomLocation | null;
  midpoint?: MidpointInfo | null;
  createdAt?: unknown;
  expiresAt?: Timestamp;
  nowMs?: number;
}

export const ROOM_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ROOM_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const BROADCAST_CHANNEL_NAME = 'you-and-me-tables';
const ROOM_STORAGE_PREFIX = 'you_and_me.v1.room.';
const FIREBASE_APP_NAME = 'you-and-me-sync';

const VALID_MESSAGE_ROLES: ReadonlySet<ChatMessage['role']> = new Set([
  'you',
  'partner',
  'assistant',
  'rsvp',
]);

let cachedApp: FirebaseApp | null = null;
let cachedConfigKey = '';

const activeUnsubs = new Map<string, () => void>();

/**
 * Generates an unguessable 128-bit CSPRNG room ID (`table-<32 hex chars>`, 38 chars),
 * within firestore.rules `isValidString(roomId, 1, 128)`.
 */
export function generateSecureRoomId(): string {
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    throw new Error('Secure random generator (crypto.getRandomValues) is unavailable.');
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `table-${hex}`;
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function sanitizeIdList(ids: unknown, maxItems: number): string[] {
  if (!Array.isArray(ids)) return [];
  const result: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().slice(0, 80);
    if (cleaned.length >= 1) {
      result.push(cleaned);
      if (result.length >= maxItems) break;
    }
  }
  return result;
}

function sanitizeFirestoreLocation(loc?: RoomLocation | null): RoomLocation | null {
  if (!loc || typeof loc !== 'object') return null;
  if (!isValidLatLng(loc.lat, loc.lng)) return null;
  const label = typeof loc.label === 'string' ? loc.label.trim().slice(0, 120) : '';
  if (label.length < 1) return null;
  const city = typeof loc.city === 'string' ? loc.city.trim().slice(0, 80) : '';

  const sanitized: RoomLocation = {
    label,
    city,
    lat: loc.lat,
    lng: loc.lng,
  };
  if (typeof loc.country === 'string') {
    sanitized.country = loc.country.trim().slice(0, 80);
  }
  if (typeof loc.source === 'string') {
    sanitized.source = loc.source.trim().slice(0, 24);
  }
  return sanitized;
}

function sanitizeMidpointEndpoint(
  point: unknown,
): { label: string; lat: number; lng: number } | null {
  if (!point || typeof point !== 'object') return null;
  const candidate = point as { label?: unknown; lat?: unknown; lng?: unknown };
  if (!isValidLatLng(candidate.lat, candidate.lng)) return null;
  const label =
    typeof candidate.label === 'string' ? candidate.label.trim().slice(0, 120) : '';
  if (label.length < 1) return null;
  return {
    label,
    lat: candidate.lat,
    lng: candidate.lng as number,
  };
}

function sanitizeFirestoreMidpoint(mid?: MidpointInfo | null): MidpointInfo | null {
  if (!mid || typeof mid !== 'object') return null;
  if (!isValidLatLng(mid.lat, mid.lng)) return null;
  const label = typeof mid.label === 'string' ? mid.label.trim().slice(0, 120) : '';
  if (label.length < 1) return null;
  if (typeof mid.walkMins !== 'number' || !Number.isFinite(mid.walkMins)) return null;
  const personA = sanitizeMidpointEndpoint(mid.personA);
  const personB = sanitizeMidpointEndpoint(mid.personB);
  if (!personA || !personB) return null;

  return {
    lat: mid.lat,
    lng: mid.lng,
    label,
    walkMins: Math.max(0, Math.min(1440, mid.walkMins)),
    personA,
    personB,
  };
}

function sanitizeFirestoreRsvpMeta(meta?: RsvpMeta | null): RsvpMeta | null {
  if (!meta || typeof meta !== 'object') return null;
  const venueName =
    typeof meta.venueName === 'string' ? meta.venueName.trim().slice(0, 120) : '';
  const dateLabel =
    typeof meta.dateLabel === 'string' ? meta.dateLabel.trim().slice(0, 80) : '';
  if (venueName.length < 1 || dateLabel.length < 1) return null;
  if (meta.status !== 'accepted' && meta.status !== 'reschedule') return null;

  const sanitized: RsvpMeta = {
    venueName,
    dateLabel,
    status: meta.status,
  };
  if (typeof meta.guestName === 'string') {
    sanitized.guestName = meta.guestName.trim().slice(0, 40);
  }
  if (typeof meta.note === 'string') {
    sanitized.note = meta.note.trim().slice(0, 500);
  }
  return sanitized;
}

/**
 * Builds a strict Firestore `tables/{roomId}` create payload matching
 * `firestore.rules` `isValidTableRoom`.
 */
export function buildFirestoreRoomCreatePayload(
  input: FirestoreRoomCreateInput,
): Record<string, unknown> {
  const hostUid = typeof input.hostUid === 'string' ? input.hostUid.trim().slice(0, 128) : '';
  if (!hostUid) {
    throw new Error('hostUid is required to build a Firestore room payload.');
  }

  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs)
    ? input.nowMs
    : Date.now();
  const roomCode =
    (typeof input.roomCode === 'string' ? input.roomCode.trim() : '').slice(0, 16) ||
    'YNM-LIVE';
  const threadTitle =
    (typeof input.threadTitle === 'string' ? input.threadTitle.trim() : '').slice(0, 120) ||
    'Shared Table';

  const defaultExpiresAt = Timestamp.fromMillis(nowMs + ROOM_TTL_MS);
  let expiresAt = input.expiresAt ?? defaultExpiresAt;
  const expiresMs = expiresAt.toMillis();
  if (expiresMs <= nowMs || expiresMs > nowMs + MAX_ROOM_TTL_MS) {
    expiresAt = defaultExpiresAt;
  }

  const payload: Record<string, unknown> = {
    roomCode,
    threadTitle,
    hostUid,
    allowGuestAiPrompts: Boolean(input.allowGuestAiPrompts ?? true),
    activePlaceIds: sanitizeIdList(input.activePlaceIds, 20),
    createdAt: input.createdAt ?? serverTimestamp(),
    expiresAt,
  };

  if (typeof input.partnerName === 'string') {
    const cleanPartner = input.partnerName.trim().slice(0, 40);
    if (cleanPartner.length > 0) {
      payload.partnerName = cleanPartner;
    }
  }

  if (typeof input.selectedPlaceId === 'string') {
    const cleanSelected = input.selectedPlaceId.trim().slice(0, 80);
    if (cleanSelected.length > 0) {
      payload.selectedPlaceId = cleanSelected;
    }
  }

  if (input.activeLocation) {
    const cleanLoc = sanitizeFirestoreLocation(input.activeLocation);
    if (cleanLoc) {
      payload.activeLocation = cleanLoc;
    }
  }

  if (input.midpoint) {
    const cleanMid = sanitizeFirestoreMidpoint(input.midpoint);
    if (cleanMid) {
      payload.midpoint = cleanMid;
    }
  }

  return payload;
}

/**
 * Builds a strict Firestore `tables/{roomId}/messages/{msgId}` payload matching
 * `firestore.rules` `isValidMessage`.
 */
export function buildFirestoreMessagePayload(
  msg: ChatMessage,
  senderUid: string,
  createdAt: unknown = serverTimestamp(),
): Record<string, unknown> {
  const cleanUid = typeof senderUid === 'string' ? senderUid.trim().slice(0, 128) : '';
  if (!cleanUid) {
    throw new Error('senderUid is required to build a Firestore message payload.');
  }

  const id =
    (typeof msg.id === 'string' ? msg.id.trim() : '').slice(0, 80) ||
    generateSecureRoomId();
  const role: ChatMessage['role'] = VALID_MESSAGE_ROLES.has(msg.role)
    ? msg.role
    : 'you';
  const senderName =
    (typeof msg.senderName === 'string' ? msg.senderName.trim() : '').slice(0, 40) ||
    'Guest';
  const text =
    (typeof msg.text === 'string' ? msg.text.trim() : '').slice(0, 2000) ||
    '...';
  const timestamp =
    (typeof msg.timestamp === 'string' ? msg.timestamp.trim() : '').slice(0, 24) ||
    'Now';

  const payload: Record<string, unknown> = {
    id,
    role,
    senderUid: cleanUid,
    senderName,
    text,
    timestamp,
    createdAt,
  };

  if (Array.isArray(msg.placeIds)) {
    const cleanPlaceIds = sanitizeIdList(msg.placeIds, 10);
    if (cleanPlaceIds.length > 0) {
      payload.placeIds = cleanPlaceIds;
    }
  }

  if (msg.rsvpMeta) {
    const cleanRsvp = sanitizeFirestoreRsvpMeta(msg.rsvpMeta);
    if (cleanRsvp) {
      payload.rsvpMeta = cleanRsvp;
    }
  }

  return payload;
}

/**
 * Builds a strict Firestore `tables/{roomId}` update patch containing ONLY fields
 * allowed by `firestore.rules` (`selectedPlaceId`, `activePlaceIds`, `midpoint`,
 * `activeLocation`, `threadTitle`). Omits `places`, `updatedAt`, and `updatedAtMs`.
 */
export function buildFirestoreMapPatch(
  patch: RoomMapPatch,
): Record<string, unknown> {
  const cleanPatch: Record<string, unknown> = {};

  if (patch.selectedPlaceId === null) {
    cleanPatch.selectedPlaceId = null;
  } else if (typeof patch.selectedPlaceId === 'string') {
    cleanPatch.selectedPlaceId = patch.selectedPlaceId.trim().slice(0, 80);
  }

  if (patch.activePlaceIds !== undefined) {
    cleanPatch.activePlaceIds = sanitizeIdList(patch.activePlaceIds, 20);
  }

  if (patch.midpoint === null) {
    cleanPatch.midpoint = null;
  } else if (patch.midpoint !== undefined) {
    const cleanMid = sanitizeFirestoreMidpoint(patch.midpoint);
    if (cleanMid) {
      cleanPatch.midpoint = cleanMid;
    }
  }

  if (patch.activeLocation === null) {
    cleanPatch.activeLocation = null;
  } else if (patch.activeLocation !== undefined) {
    const cleanLoc = sanitizeFirestoreLocation(patch.activeLocation);
    if (cleanLoc) {
      cleanPatch.activeLocation = cleanLoc;
    }
  }

  if (typeof patch.threadTitle === 'string') {
    const cleanTitle = patch.threadTitle.trim().slice(0, 120);
    if (cleanTitle.length > 0) {
      cleanPatch.threadTitle = cleanTitle;
    }
  }

  return cleanPatch;
}

export function getSyncMode(): SyncMode {
  return loadFirebaseConfig() ? 'firebase' : 'broadcast';
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  try {
    return new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  } catch {
    return null;
  }
}

function readLocalRoom(roomId: string): RoomStateSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${ROOM_STORAGE_PREFIX}${roomId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomStateSnapshot;
    if (!parsed || typeof parsed.roomId !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalRoom(snapshot: RoomStateSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${ROOM_STORAGE_PREFIX}${snapshot.roomId}`,
      JSON.stringify(snapshot),
    );
  } catch {
    // Ignore quota/private-mode storage errors
  }
  const channel = getBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage({ type: 'room-update', roomId: snapshot.roomId, snapshot });
    } catch {
      // Ignore postMessage failures
    } finally {
      channel.close();
    }
  }
}

async function getFirebaseServices(
  overrideConfig?: FirebaseWebConfig,
): Promise<{ app: FirebaseApp; db: Firestore; uid: string } | null> {
  const config = overrideConfig ?? loadFirebaseConfig();
  if (!config) return null;

  const configKey = `${config.apiKey}|${config.projectId}|${config.appId}|${config.authDomain}`;
  if (cachedApp && cachedConfigKey !== configKey) {
    try {
      await deleteApp(cachedApp);
    } catch {
      // Ignore teardown errors
    }
    cachedApp = null;
  }

  if (!cachedApp) {
    const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME);
    if (existing) {
      cachedApp = existing;
    } else {
      cachedApp = initializeApp(config, FIREBASE_APP_NAME);
    }
    cachedConfigKey = configKey;
  }

  const auth = getAuth(cachedApp);
  let uid = auth.currentUser?.uid ?? '';
  if (!uid) {
    const cred = await signInAnonymously(auth);
    uid = cred.user.uid;
  }
  const db = getFirestore(cachedApp);
  return { app: cachedApp, db, uid };
}

function stripUndefinedDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function testFirebaseConnection(
  config?: FirebaseWebConfig,
): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const startedAt = Date.now();
  const target = config ?? loadFirebaseConfig();
  if (!target || !target.apiKey || !target.projectId || !target.appId) {
    return {
      ok: false,
      message: 'Enter apiKey, projectId, and appId to test Firebase Spark sync.',
      latencyMs: 0,
    };
  }

  let services: { app: FirebaseApp; db: Firestore; uid: string } | null = null;
  try {
    services = await getFirebaseServices(target);
    if (!services) {
      return {
        ok: false,
        message: 'Could not initialize Firebase configuration.',
        latencyMs: Date.now() - startedAt,
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase connection failed';
    return {
      ok: false,
      message: msg.slice(0, 140),
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    // Probe a non-existent room doc: firestore.rules requires `resource != null && isRoomUnexpired(resource.data)`
    // on `get`, so a Firestore `permission-denied` response after successful anonymous auth confirms
    // both Auth and Firestore network round-trip succeeded with security rules actively protecting rooms.
    const probeRef = doc(services.db, 'tables', '__health_probe__');
    await getDoc(probeRef);

    return {
      ok: true,
      message: `Connected to Firebase project "${target.projectId}"`,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied' || code === 'firestore/permission-denied') {
      return {
        ok: true,
        message: `Connected to Firebase project "${target.projectId}" (security rules active)`,
        latencyMs: Date.now() - startedAt,
      };
    }
    const msg = err instanceof Error ? err.message : 'Firebase connection failed';
    return {
      ok: false,
      message: msg.slice(0, 140),
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function createSharedRoom(
  thread: DateThread,
  places: Place[],
  activeLocation?: RoomLocation,
  hostName = 'You',
): Promise<{ roomId: string; roomCode: string; syncMode: SyncMode }> {
  const roomId =
    thread.roomSlug && thread.roomSlug.trim().length > 0
      ? thread.roomSlug.trim().slice(0, 128)
      : generateSecureRoomId();
  const roomCode = (
    thread.roomCode && thread.roomCode.trim().length > 0
      ? thread.roomCode.trim()
      : `YNM-${Math.floor(100 + Math.random() * 900)}`
  ).slice(0, 16);

  const snapshot: RoomStateSnapshot = stripUndefinedDeep({
    roomId,
    roomCode,
    hostName,
    threadTitle: thread.title,
    allowGuestAiPrompts: true,
    activePlaceIds: thread.activePlaceIds,
    selectedPlaceId: thread.selectedPlaceId,
    places: places.slice(0, 12),
    midpoint: thread.midpoint,
    activeLocation,
    messages: thread.messages,
    participants: [hostName],
    updatedAt: Date.now(),
  });

  // Always persist to local BroadcastChannel state for instant same-browser multi-tab sync
  writeLocalRoom(snapshot);

  if (getSyncMode() === 'firebase') {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const roomRef = doc(services.db, 'tables', roomId);
        const roomPayload = buildFirestoreRoomCreatePayload({
          roomCode,
          threadTitle: snapshot.threadTitle,
          hostUid: services.uid,
          allowGuestAiPrompts: snapshot.allowGuestAiPrompts,
          activePlaceIds: snapshot.activePlaceIds,
          partnerName: thread.partnerName,
          selectedPlaceId: snapshot.selectedPlaceId,
          activeLocation: snapshot.activeLocation,
          midpoint: snapshot.midpoint,
        });
        await setDoc(roomRef, roomPayload);

        const messagesCol = collection(services.db, 'tables', roomId, 'messages');
        for (let i = 0; i < snapshot.messages.length; i += 1) {
          const msg = snapshot.messages[i];
          const msgPayload = buildFirestoreMessagePayload(msg, services.uid);
          const msgDocId = String(msgPayload.id).replace(/\//g, '-').slice(0, 128);
          await setDoc(doc(messagesCol, msgDocId), msgPayload);
        }

        return { roomId, roomCode, syncMode: 'firebase' };
      }
    } catch {
      // Degrade seamlessly to BroadcastChannel if Firebase Spark rules/auth fail
    }
  }

  return { roomId, roomCode, syncMode: 'broadcast' };
}

export function joinSharedRoom(
  roomId: string,
  guestName: string,
  onRoomUpdate: (snapshot: RoomStateSnapshot) => void,
): () => void {
  leaveSharedRoom(roomId);

  const cleanGuest = (guestName.trim() || 'Guest').slice(0, 40);
  let disposed = false;

  // 1. BroadcastChannel + localStorage storage event subscription (always active for instant local sync)
  const existing = readLocalRoom(roomId);
  if (existing) {
    const nextParticipants = existing.participants.includes(cleanGuest)
      ? existing.participants
      : [...existing.participants, cleanGuest];
    const updated: RoomStateSnapshot = {
      ...existing,
      participants: nextParticipants,
      updatedAt: Date.now(),
    };
    writeLocalRoom(updated);
    onRoomUpdate(updated);
  }

  const channel = getBroadcastChannel();
  const handleChannelMessage = (event: MessageEvent) => {
    if (disposed) return;
    const data = event.data as {
      type?: string;
      roomId?: string;
      snapshot?: RoomStateSnapshot;
    };
    if (data?.type === 'room-update' && data.roomId === roomId && data.snapshot) {
      onRoomUpdate(data.snapshot);
    }
  };
  if (channel) {
    channel.addEventListener('message', handleChannelMessage);
  }

  const handleStorageEvent = (event: StorageEvent) => {
    if (disposed) return;
    if (event.key === `${ROOM_STORAGE_PREFIX}${roomId}` && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as RoomStateSnapshot;
        if (parsed && parsed.roomId === roomId) {
          onRoomUpdate(parsed);
        }
      } catch {
        // Ignore malformed storage updates
      }
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageEvent);
  }

  // 2. Firebase Firestore real-time subscription when configured
  let unsubRoom: (() => void) | null = null;
  let unsubMessages: (() => void) | null = null;

  if (getSyncMode() === 'firebase') {
    void (async () => {
      try {
        const services = await getFirebaseServices();
        if (!services || disposed) return;

        const roomRef = doc(services.db, 'tables', roomId);
        let latestMeta: Omit<RoomStateSnapshot, 'messages'> | null = null;
        let latestMessages: ChatMessage[] = [];

        const emitCombined = () => {
          if (disposed || !latestMeta) return;
          const combined: RoomStateSnapshot = {
            ...latestMeta,
            messages: latestMessages,
          };
          onRoomUpdate(combined);
        };

        const existingSnap = await getDoc(roomRef);
        if (existingSnap.exists()) {
          const data = existingSnap.data();
          if (data.partnerName !== cleanGuest) {
            await updateDoc(roomRef, {
              partnerName: cleanGuest,
            });
          }
        }

        unsubRoom = onSnapshot(roomRef, (snap) => {
          if (!snap.exists() || disposed) return;
          const d = snap.data();
          const localCached = readLocalRoom(roomId);
          const hostName = localCached?.hostName || 'Host';
          const partnerName =
            typeof d.partnerName === 'string' && d.partnerName.trim().length > 0
              ? d.partnerName.trim()
              : undefined;
          const participants: string[] = [hostName];
          if (partnerName && !participants.includes(partnerName)) {
            participants.push(partnerName);
          }
          const createdAtMs =
            d.createdAt && typeof (d.createdAt as Timestamp).toMillis === 'function'
              ? (d.createdAt as Timestamp).toMillis()
              : Date.now();
          latestMeta = {
            roomId,
            roomCode: typeof d.roomCode === 'string' ? d.roomCode : 'YNM-LIVE',
            hostName,
            threadTitle:
              typeof d.threadTitle === 'string' ? d.threadTitle : 'Shared Table',
            allowGuestAiPrompts:
              typeof d.allowGuestAiPrompts === 'boolean'
                ? d.allowGuestAiPrompts
                : true,
            activePlaceIds: Array.isArray(d.activePlaceIds)
              ? (d.activePlaceIds as string[])
              : [],
            selectedPlaceId:
              typeof d.selectedPlaceId === 'string' ? d.selectedPlaceId : undefined,
            places: localCached?.places ?? [],
            midpoint: (d.midpoint as MidpointInfo | null) ?? undefined,
            activeLocation: (d.activeLocation as RoomLocation | null) ?? undefined,
            participants,
            updatedAt: createdAtMs,
          };
          emitCombined();
        });

        const messagesQuery = query(
          collection(services.db, 'tables', roomId, 'messages'),
          orderBy('createdAt', 'asc'),
        );
        unsubMessages = onSnapshot(messagesQuery, (snap) => {
          if (disposed) return;
          latestMessages = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              role: d.role as ChatMessage['role'],
              senderName:
                typeof d.senderName === 'string' ? d.senderName : 'Guest',
              text: typeof d.text === 'string' ? d.text : '',
              timestamp: typeof d.timestamp === 'string' ? d.timestamp : 'Now',
              placeIds: Array.isArray(d.placeIds)
                ? (d.placeIds as string[])
                : undefined,
              rsvpMeta: d.rsvpMeta as RsvpMeta | undefined,
            };
          });
          emitCombined();
        });
      } catch {
        // Keep BroadcastChannel listener running gracefully
      }
    })();
  }

  const cleanup = () => {
    disposed = true;
    if (channel) {
      channel.removeEventListener('message', handleChannelMessage);
      channel.close();
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorageEvent);
    }
    if (unsubRoom) unsubRoom();
    if (unsubMessages) unsubMessages();
    activeUnsubs.delete(roomId);
  };

  activeUnsubs.set(roomId, cleanup);
  return cleanup;
}

export async function pushRoomMessage(
  roomId: string,
  msg: ChatMessage,
): Promise<void> {
  const existing = readLocalRoom(roomId);
  if (existing) {
    const alreadyPresent = existing.messages.some((m) => m.id === msg.id);
    const nextMessages = alreadyPresent
      ? existing.messages.map((m) => (m.id === msg.id ? msg : m))
      : [...existing.messages, msg];
    writeLocalRoom({
      ...existing,
      messages: nextMessages,
      updatedAt: Date.now(),
    });
  }

  if (getSyncMode() === 'firebase') {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const messagesCol = collection(services.db, 'tables', roomId, 'messages');
        await addDoc(messagesCol, buildFirestoreMessagePayload(msg, services.uid));
      }
    } catch {
      // Ignore Firebase write failure when offline
    }
  }
}

export async function syncRoomMapState(
  roomId: string,
  patch: RoomMapPatch,
): Promise<void> {
  const existing = readLocalRoom(roomId);
  if (existing) {
    writeLocalRoom(
      stripUndefinedDeep({
        ...existing,
        ...(patch.selectedPlaceId !== undefined
          ? { selectedPlaceId: patch.selectedPlaceId ?? undefined }
          : {}),
        ...(patch.activePlaceIds !== undefined
          ? { activePlaceIds: patch.activePlaceIds }
          : {}),
        ...(patch.places !== undefined ? { places: patch.places.slice(0, 12) } : {}),
        ...(patch.midpoint !== undefined
          ? { midpoint: patch.midpoint ?? undefined }
          : {}),
        ...(patch.activeLocation !== undefined
          ? { activeLocation: patch.activeLocation ?? undefined }
          : {}),
        ...(patch.threadTitle !== undefined
          ? { threadTitle: patch.threadTitle }
          : {}),
        updatedAt: Date.now(),
      }),
    );
  }

  const cleanPatch = buildFirestoreMapPatch(patch);
  if (Object.keys(cleanPatch).length > 0 && getSyncMode() === 'firebase') {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const roomRef = doc(services.db, 'tables', roomId);
        await updateDoc(roomRef, cleanPatch);
      }
    } catch {
      // Ignore Firebase sync error gracefully
    }
  }
}

export function leaveSharedRoom(roomId: string): void {
  const unsub = activeUnsubs.get(roomId);
  if (unsub) {
    unsub();
  }
}
