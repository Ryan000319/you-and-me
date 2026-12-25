import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { ChatMessage, MidpointInfo, Place } from '../../types';

const mockSignInAnonymously = vi.fn();
const mockGetAuth = vi.fn();
const mockGetDoc = vi.fn();
const mockGetFirestore = vi.fn();
const mockInitializeApp = vi.fn();
const mockGetApps = vi.fn();
const mockDeleteApp = vi.fn();

vi.mock('firebase/app', () => ({
  initializeApp: (...args: unknown[]) => mockInitializeApp(...args),
  getApps: (...args: unknown[]) => mockGetApps(...args),
  deleteApp: (...args: unknown[]) => mockDeleteApp(...args),
}));

vi.mock('firebase/auth', () => ({
  getAuth: (...args: unknown[]) => mockGetAuth(...args),
  signInAnonymously: (...args: unknown[]) => mockSignInAnonymously(...args),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>(
    'firebase/firestore',
  );
  return {
    ...actual,
    getFirestore: (...args: unknown[]) => mockGetFirestore(...args),
    getDoc: (...args: unknown[]) => mockGetDoc(...args),
    doc: (...args: unknown[]) => ({ path: args.slice(1).join('/') }),
  };
});

import {
  buildFirestoreMapPatch,
  buildFirestoreMessagePayload,
  buildFirestoreRoomCreatePayload,
  generateSecureRoomId,
  ROOM_TTL_MS,
  testFirebaseConnection,
  type RoomLocation,
} from '../roomSync';

const ALLOWED_ROOM_KEYS = new Set([
  'roomCode',
  'threadTitle',
  'hostUid',
  'partnerName',
  'allowGuestAiPrompts',
  'activeLocation',
  'activePlaceIds',
  'selectedPlaceId',
  'midpoint',
  'createdAt',
  'expiresAt',
]);

const REQUIRED_ROOM_KEYS = [
  'roomCode',
  'threadTitle',
  'hostUid',
  'allowGuestAiPrompts',
  'activePlaceIds',
  'createdAt',
  'expiresAt',
] as const;

const ALLOWED_MESSAGE_KEYS = new Set([
  'id',
  'role',
  'senderUid',
  'senderName',
  'text',
  'timestamp',
  'createdAt',
  'placeIds',
  'rsvpMeta',
]);

const REQUIRED_MESSAGE_KEYS = [
  'id',
  'role',
  'senderUid',
  'senderName',
  'text',
  'timestamp',
  'createdAt',
] as const;

const ALLOWED_MAP_PATCH_KEYS = new Set([
  'selectedPlaceId',
  'activePlaceIds',
  'midpoint',
  'activeLocation',
  'threadTitle',
]);

const SAMPLE_MIDPOINT: MidpointInfo = {
  lat: 3.149,
  lng: 101.694,
  label: 'Mid Valley Halfway',
  walkMins: 12,
  personA: { label: 'Bangsar', lat: 3.13, lng: 101.67 },
  personB: { label: 'KLCC', lat: 3.158, lng: 101.712 },
};

const SAMPLE_LOCATION: RoomLocation = {
  label: 'Bangsar, Kuala Lumpur',
  city: 'Kuala Lumpur',
  lat: 3.13,
  lng: 101.67,
  country: 'Malaysia',
  source: 'gps',
};

describe('roomSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetApps.mockReturnValue([]);
    mockInitializeApp.mockReturnValue({ name: 'you-and-me-sync' });
    mockGetFirestore.mockReturnValue({ type: 'mock-firestore' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('generateSecureRoomId', () => {
    it('generates a 128-bit CSPRNG room ID matching firestore.rules length bounds', () => {
      const spy = vi.spyOn(globalThis.crypto, 'getRandomValues');
      const id = generateSecureRoomId();

      expect(spy).toHaveBeenCalledTimes(1);
      const passedBuffer = spy.mock.calls[0]?.[0];
      expect(passedBuffer).toBeInstanceOf(Uint8Array);
      expect(passedBuffer?.byteLength).toBe(16);

      expect(id).toMatch(/^table-[0-9a-f]{32}$/);
      expect(id.length).toBe(38);
      expect(id.length).toBeGreaterThanOrEqual(1);
      expect(id.length).toBeLessThanOrEqual(128);
    });

    it('produces distinct room IDs across repeated calls', () => {
      const ids = new Set(Array.from({ length: 24 }, () => generateSecureRoomId()));
      expect(ids.size).toBe(24);
    });
  });

  describe('buildFirestoreRoomCreatePayload', () => {
    it('includes all required fields and ONLY keys allowed by firestore.rules isValidTableRoom', () => {
      const nowMs = Date.UTC(2026, 11, 25, 9, 0, 0);
      const payload = buildFirestoreRoomCreatePayload({
        roomCode: 'YNM-420',
        threadTitle: 'Friday Ramen & Matcha',
        hostUid: 'anon-uid-12345',
        allowGuestAiPrompts: true,
        activePlaceIds: ['place-1', 'place-2'],
        partnerName: 'Alex',
        selectedPlaceId: 'place-1',
        activeLocation: {
          ...SAMPLE_LOCATION,
          ...({ extraDisallowed: 'nope' } as Record<string, unknown>),
        },
        midpoint: {
          ...SAMPLE_MIDPOINT,
          personA: {
            ...SAMPLE_MIDPOINT.personA,
            ...({ leakedKey: 123 } as Record<string, unknown>),
          },
          ...({ extraField: 'strip-me' } as Record<string, unknown>),
        },
        nowMs,
      });

      for (const reqKey of REQUIRED_ROOM_KEYS) {
        expect(payload).toHaveProperty(reqKey);
      }

      for (const key of Object.keys(payload)) {
        expect(ALLOWED_ROOM_KEYS.has(key)).toBe(true);
      }

      // Explicitly verify disallowed legacy fields are never emitted
      expect(payload).not.toHaveProperty('roomId');
      expect(payload).not.toHaveProperty('hostName');
      expect(payload).not.toHaveProperty('places');
      expect(payload).not.toHaveProperty('participants');
      expect(payload).not.toHaveProperty('updatedAt');
      expect(payload).not.toHaveProperty('updatedAtMs');

      // Validate TTL bounds (> now and <= +30d, default +7d)
      expect(payload.expiresAt).toBeInstanceOf(Timestamp);
      const expiresMs = (payload.expiresAt as Timestamp).toMillis();
      expect(expiresMs).toBe(nowMs + ROOM_TTL_MS);
      expect(expiresMs).toBeGreaterThan(nowMs);
      expect(expiresMs).toBeLessThanOrEqual(nowMs + 30 * 24 * 60 * 60 * 1000);

      // Nested location & midpoint shapes match firestore.rules exactly
      expect(Object.keys(payload.activeLocation as Record<string, unknown>).sort()).toEqual([
        'city',
        'country',
        'label',
        'lat',
        'lng',
        'source',
      ]);
      expect(Object.keys(payload.midpoint as Record<string, unknown>).sort()).toEqual([
        'label',
        'lat',
        'lng',
        'personA',
        'personB',
        'walkMins',
      ]);
      expect(
        Object.keys(
          (payload.midpoint as MidpointInfo).personA as unknown as Record<string, unknown>,
        ).sort(),
      ).toEqual(['label', 'lat', 'lng']);
    });

    it('enforces firestore.rules string length, list size, coordinate, and TTL bounds', () => {
      const nowMs = Date.UTC(2026, 11, 25, 9, 0, 0);
      const payload = buildFirestoreRoomCreatePayload({
        roomCode: 'X'.repeat(40),
        threadTitle: 'T'.repeat(200),
        hostUid: 'U'.repeat(200),
        partnerName: 'P'.repeat(80),
        selectedPlaceId: 'S'.repeat(120),
        activePlaceIds: Array.from({ length: 30 }, (_, i) => `${'id-'.repeat(35)}${i}`),
        activeLocation: { label: 'Bad Coords', city: 'Nowhere', lat: 999, lng: 10 },
        midpoint: { ...SAMPLE_MIDPOINT, walkMins: 5000 },
        expiresAt: Timestamp.fromMillis(nowMs + 90 * 24 * 60 * 60 * 1000),
        nowMs,
      });

      expect((payload.roomCode as string).length).toBeLessThanOrEqual(16);
      expect((payload.threadTitle as string).length).toBeLessThanOrEqual(120);
      expect((payload.hostUid as string).length).toBeLessThanOrEqual(128);
      expect((payload.partnerName as string).length).toBeLessThanOrEqual(40);
      expect((payload.selectedPlaceId as string).length).toBeLessThanOrEqual(80);

      const activeIds = payload.activePlaceIds as string[];
      expect(activeIds.length).toBe(20);
      expect(activeIds.every((id) => id.length >= 1 && id.length <= 80)).toBe(true);

      // Invalid lat/lng location is omitted instead of violating isValidLocation
      expect(payload.activeLocation).toBeUndefined();

      // walkMins is clamped to <= 1440
      expect((payload.midpoint as MidpointInfo).walkMins).toBe(1440);

      // Over-30d expiresAt falls back to safe 7-day TTL
      expect((payload.expiresAt as Timestamp).toMillis()).toBe(nowMs + ROOM_TTL_MS);
    });

    it('throws when hostUid is missing', () => {
      expect(() =>
        buildFirestoreRoomCreatePayload({
          roomCode: 'YNM-101',
          threadTitle: 'Coffee',
          hostUid: '   ',
        }),
      ).toThrow(/hostUid/i);
    });
  });

  describe('buildFirestoreMessagePayload', () => {
    it('strips disallowed UI fields and emits ONLY firestore.rules isValidMessage keys', () => {
      const msg: ChatMessage = {
        id: 'msg-001',
        role: 'assistant',
        senderName: 'You & Me Concierge',
        text: 'Try Matcha Kissa Nori for quiet canal booths.',
        timestamp: '8:45 PM',
        placeIds: ['p-1', 'p-2'],
        discoveryTrace: {
          parsedTags: ['matcha'],
          steps: [],
          durationMs: 420,
          consensusSummary: 'ok',
          totalSignals: 2,
        },
        followUpQuestions: ['Any parking nearby?'],
        isError: false,
        rsvpMeta: {
          venueName: 'Matcha Kissa Nori',
          dateLabel: 'Fri 8:00 PM',
          status: 'accepted',
          guestName: 'Alex',
          note: 'Cannot wait!',
          ...({ unsupported: 'strip' } as Record<string, unknown>),
        },
      };

      const payload = buildFirestoreMessagePayload(msg, 'uid-abc-123');

      for (const reqKey of REQUIRED_MESSAGE_KEYS) {
        expect(payload).toHaveProperty(reqKey);
      }

      for (const key of Object.keys(payload)) {
        expect(ALLOWED_MESSAGE_KEYS.has(key)).toBe(true);
      }

      expect(payload).not.toHaveProperty('createdAtMs');
      expect(payload).not.toHaveProperty('discoveryTrace');
      expect(payload).not.toHaveProperty('followUpQuestions');
      expect(payload).not.toHaveProperty('isError');

      expect(payload.senderUid).toBe('uid-abc-123');
      expect(Object.keys(payload.rsvpMeta as Record<string, unknown>).sort()).toEqual([
        'dateLabel',
        'guestName',
        'note',
        'status',
        'venueName',
      ]);
    });

    it('enforces message field length and placeIds<=10 bounds', () => {
      const msg: ChatMessage = {
        id: 'm'.repeat(120),
        role: 'partner',
        senderName: 'N'.repeat(90),
        text: 'A'.repeat(3000),
        timestamp: 'T'.repeat(50),
        placeIds: Array.from({ length: 15 }, (_, i) => `${'p'.repeat(100)}-${i}`),
        rsvpMeta: {
          venueName: 'V'.repeat(200),
          dateLabel: 'D'.repeat(120),
          status: 'reschedule',
          guestName: 'G'.repeat(80),
          note: 'X'.repeat(700),
        },
      };

      const payload = buildFirestoreMessagePayload(msg, 'uid-1');

      expect((payload.id as string).length).toBe(80);
      expect((payload.senderName as string).length).toBe(40);
      expect((payload.text as string).length).toBe(2000);
      expect((payload.timestamp as string).length).toBe(24);
      expect((payload.placeIds as string[]).length).toBe(10);
      expect((payload.placeIds as string[]).every((id) => id.length <= 80)).toBe(true);

      const rsvp = payload.rsvpMeta as Record<string, string>;
      expect(rsvp.venueName.length).toBe(120);
      expect(rsvp.dateLabel.length).toBe(80);
      expect(rsvp.guestName.length).toBe(40);
      expect(rsvp.note.length).toBe(500);
    });
  });

  describe('buildFirestoreMapPatch', () => {
    it('omits places, updatedAt, updatedAtMs and preserves only allowed room patch fields', () => {
      const patch = buildFirestoreMapPatch({
        selectedPlaceId: 'place-9',
        activePlaceIds: ['place-9', 'place-10'],
        places: [{ id: 'place-9' } as Place],
        midpoint: SAMPLE_MIDPOINT,
        activeLocation: SAMPLE_LOCATION,
        threadTitle: 'Saturday Brunch Plan',
      });

      for (const key of Object.keys(patch)) {
        expect(ALLOWED_MAP_PATCH_KEYS.has(key)).toBe(true);
      }
      expect(patch).not.toHaveProperty('places');
      expect(patch).not.toHaveProperty('updatedAt');
      expect(patch).not.toHaveProperty('updatedAtMs');
      expect(patch.selectedPlaceId).toBe('place-9');
      expect(patch.activePlaceIds).toEqual(['place-9', 'place-10']);
      expect(patch.threadTitle).toBe('Saturday Brunch Plan');
    });

    it('returns an empty patch when only disallowed fields like places are passed', () => {
      const patch = buildFirestoreMapPatch({
        places: [{ id: 'place-1' } as Place],
      });
      expect(Object.keys(patch)).toHaveLength(0);
    });

    it('permits explicit null clearing for optional map fields', () => {
      const patch = buildFirestoreMapPatch({
        selectedPlaceId: null,
        midpoint: null,
        activeLocation: null,
      });
      expect(patch).toEqual({
        selectedPlaceId: null,
        midpoint: null,
        activeLocation: null,
      });
    });
  });

  describe('testFirebaseConnection', () => {
    const validConfig = {
      apiKey: 'AIzaSyFakeValidKey123456',
      authDomain: 'demo-proj.firebaseapp.com',
      projectId: 'demo-proj',
      appId: '1:12345:web:abcdef',
    };

    it('treats Firestore permission-denied after successful anonymous auth as a valid connection', async () => {
      mockGetAuth.mockReturnValue({ currentUser: null });
      mockSignInAnonymously.mockResolvedValue({ user: { uid: 'anon-uid-99' } });
      mockGetDoc.mockRejectedValue(
        Object.assign(new Error('Missing or insufficient permissions.'), {
          code: 'permission-denied',
        }),
      );

      const result = await testFirebaseConnection(validConfig);
      expect(result.ok).toBe(true);
      expect(result.message).toContain('demo-proj');
      expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
    });

    it('fails when anonymous authentication fails (e.g., auth/operation-not-allowed)', async () => {
      mockGetAuth.mockReturnValue({ currentUser: null });
      mockSignInAnonymously.mockRejectedValue(
        Object.assign(new Error('Firebase: Error (auth/operation-not-allowed).'), {
          code: 'auth/operation-not-allowed',
        }),
      );

      const result = await testFirebaseConnection(validConfig);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('auth/operation-not-allowed');
      expect(mockGetDoc).not.toHaveBeenCalled();
    });

    it('fails on non-permission Firestore network errors', async () => {
      mockGetAuth.mockReturnValue({ currentUser: { uid: 'anon-uid-99' } });
      mockGetDoc.mockRejectedValue(
        Object.assign(new Error('Failed to get document because the client is offline.'), {
          code: 'unavailable',
        }),
      );

      const result = await testFirebaseConnection(validConfig);
      expect(result.ok).toBe(false);
      expect(result.message).toContain('offline');
    });
  });
});
