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
import type { ChatMessage, DateThread, MidpointInfo, Place } from '../types';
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
  selectedPlaceId?: string;
  activePlaceIds?: string[];
  places?: Place[];
  midpoint?: MidpointInfo;
  activeLocation?: RoomLocation;
  threadTitle?: string;
}

const BROADCAST_CHANNEL_NAME = 'you-and-me-tables';
const ROOM_STORAGE_PREFIX = 'you_and_me.v1.room.';
const FIREBASE_APP_NAME = 'you-and-me-sync';

let cachedApp: FirebaseApp | null = null;
let cachedConfigKey = '';

const activeUnsubs = new Map<string, () => void>();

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
): Promise<{ app: FirebaseApp; db: Firestore } | null> {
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
  if (!auth.currentUser) {
    await signInAnonymously(auth);
  }
  const db = getFirestore(cachedApp);
  return { app: cachedApp, db };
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

  try {
    const services = await getFirebaseServices(target);
    if (!services) {
      return {
        ok: false,
        message: 'Could not initialize Firebase configuration.',
        latencyMs: Date.now() - startedAt,
      };
    }

    // Read a lightweight health probe document (missing doc still validates auth + network)
    const probeRef = doc(services.db, 'tables', '__health_probe__');
    await getDoc(probeRef);

    return {
      ok: true,
      message: `Connected to Firebase project "${target.projectId}"`,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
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
    thread.roomSlug ||
    `table-${Math.random().toString(36).slice(2, 8)}`;
  const roomCode =
    thread.roomCode ||
    `YNM-${Math.floor(100 + Math.random() * 900)}`;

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
        await setDoc(roomRef, {
          roomId,
          roomCode,
          hostName,
          threadTitle: snapshot.threadTitle,
          allowGuestAiPrompts: snapshot.allowGuestAiPrompts,
          activePlaceIds: snapshot.activePlaceIds,
          selectedPlaceId: snapshot.selectedPlaceId ?? null,
          places: snapshot.places,
          midpoint: snapshot.midpoint ?? null,
          activeLocation: snapshot.activeLocation ?? null,
          participants: snapshot.participants,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedAtMs: Date.now(),
        });

        const messagesCol = collection(services.db, 'tables', roomId, 'messages');
        for (let i = 0; i < snapshot.messages.length; i += 1) {
          const msg = snapshot.messages[i];
          await setDoc(doc(messagesCol, msg.id), {
            ...stripUndefinedDeep(msg),
            createdAtMs: Date.now() + i,
            createdAt: Timestamp.fromMillis(Date.now() + i),
          });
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

  const cleanGuest = guestName.trim() || 'Guest';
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
          const currentParticipants = Array.isArray(data.participants)
            ? (data.participants as string[])
            : [];
          if (!currentParticipants.includes(cleanGuest)) {
            await updateDoc(roomRef, {
              participants: [...currentParticipants, cleanGuest],
              updatedAt: serverTimestamp(),
              updatedAtMs: Date.now(),
            });
          }
        }

        unsubRoom = onSnapshot(roomRef, (snap) => {
          if (!snap.exists() || disposed) return;
          const d = snap.data();
          latestMeta = {
            roomId,
            roomCode: typeof d.roomCode === 'string' ? d.roomCode : 'YNM-LIVE',
            hostName: typeof d.hostName === 'string' ? d.hostName : 'Host',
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
            places: Array.isArray(d.places) ? (d.places as Place[]) : [],
            midpoint: (d.midpoint as MidpointInfo | null) ?? undefined,
            activeLocation: (d.activeLocation as RoomLocation | null) ?? undefined,
            participants: Array.isArray(d.participants)
              ? (d.participants as string[])
              : [cleanGuest],
            updatedAt:
              typeof d.updatedAtMs === 'number' ? d.updatedAtMs : Date.now(),
          };
          emitCombined();
        });

        const messagesQuery = query(
          collection(services.db, 'tables', roomId, 'messages'),
          orderBy('createdAtMs', 'asc'),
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
              discoveryTrace: d.discoveryTrace,
              placeIds: Array.isArray(d.placeIds)
                ? (d.placeIds as string[])
                : undefined,
              rsvpMeta: d.rsvpMeta,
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
        await addDoc(messagesCol, {
          ...stripUndefinedDeep(msg),
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
        });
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
          ? { selectedPlaceId: patch.selectedPlaceId }
          : {}),
        ...(patch.activePlaceIds !== undefined
          ? { activePlaceIds: patch.activePlaceIds }
          : {}),
        ...(patch.places !== undefined ? { places: patch.places.slice(0, 12) } : {}),
        ...(patch.midpoint !== undefined ? { midpoint: patch.midpoint } : {}),
        ...(patch.activeLocation !== undefined
          ? { activeLocation: patch.activeLocation }
          : {}),
        ...(patch.threadTitle !== undefined
          ? { threadTitle: patch.threadTitle }
          : {}),
        updatedAt: Date.now(),
      }),
    );
  }

  if (getSyncMode() === 'firebase') {
    try {
      const services = await getFirebaseServices();
      if (services) {
        const roomRef = doc(services.db, 'tables', roomId);
        const cleanPatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
          updatedAtMs: Date.now(),
        };
        if (patch.selectedPlaceId !== undefined) {
          cleanPatch.selectedPlaceId = patch.selectedPlaceId;
        }
        if (patch.activePlaceIds !== undefined) {
          cleanPatch.activePlaceIds = patch.activePlaceIds;
        }
        if (patch.places !== undefined) {
          cleanPatch.places = stripUndefinedDeep(patch.places.slice(0, 12));
        }
        if (patch.midpoint !== undefined) {
          cleanPatch.midpoint = stripUndefinedDeep(patch.midpoint);
        }
        if (patch.activeLocation !== undefined) {
          cleanPatch.activeLocation = stripUndefinedDeep(patch.activeLocation);
        }
        if (patch.threadTitle !== undefined) {
          cleanPatch.threadTitle = patch.threadTitle;
        }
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
