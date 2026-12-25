import { describe, expect, it } from 'vitest';
import type {
  DateInvitePayload,
  PlaySessionPayload,
  TableRoomPayload,
} from '../../types';
import {
  buildAppleDirectionsUrl,
  buildGoogleDirectionsUrl,
  buildInviteShareUrl,
  buildPlayShareUrl,
  buildTableShareUrl,
  buildWazeDirectionsUrl,
  decodeBase64Url,
  encodeBase64Url,
  formatPlaceCoordinates,
  parseInviteFromSearch,
  parsePlayFromSearch,
  parseTableFromSearch,
} from '../inviteUrl';

const SAMPLE_INVITE: DateInvitePayload = {
  id: 'inv-cjk-1',
  venueId: 'matcha-kissa-nori',
  venueName: 'Matcha Kissa Nori 中目黒',
  neighborhood: 'Nakameguro',
  city: 'Tokyo',
  address: '1-18-4 Aobadai, Meguro-ku, Tokyo',
  lat: 35.6458,
  lng: 139.6976,
  image: '/images/foods/matcha.jpg',
  rating: 4.9,
  priceLevel: '$$',
  hostName: 'Ryan',
  guestName: 'Maya',
  dateISO: '2026-12-18',
  time24: '19:30',
  vibeTag: 'Canal Dessert Date',
  personalNote: 'Uji matcha & café stroll — 小红书 favorite',
  theme: 'patisserie',
  fontPairing: 'quicksand',
};

const SAMPLE_TABLE: TableRoomPayload = {
  slug: 'nakameguro-8k2m',
  roomCode: 'YNM-482',
  hostName: 'Ryan',
  threadTitle: 'Friday Matcha & Ramen',
  allowGuestAiPrompts: true,
  placeIds: ['matcha-kissa-nori', 'menya-tsuki-ramen'],
};

describe('inviteUrl utilities', () => {
  it('round-trips UTF-8, accented, and CJK payloads through Base64URL', () => {
    const token = encodeBase64Url(SAMPLE_INVITE);
    expect(token).not.toMatch(/[+/=]/);

    const decoded = decodeBase64Url<DateInvitePayload>(token);
    expect(decoded).toEqual(SAMPLE_INVITE);
    expect(decodeBase64Url('%%%invalid%%%')).toBeNull();
  });

  it('builds and parses ?invite= share URLs cleanly', () => {
    const shareUrl = buildInviteShareUrl(
      SAMPLE_INVITE,
      'https://you-and-me.pages.dev/',
    );
    const parsedUrl = new URL(shareUrl);

    expect(parsedUrl.origin).toBe('https://you-and-me.pages.dev');
    expect(parsedUrl.searchParams.has('invite')).toBe(true);

    const recovered = parseInviteFromSearch(parsedUrl.search);
    expect(recovered).toEqual(SAMPLE_INVITE);
    expect(parseInviteFromSearch('?other=1')).toBeNull();
  });

  it('builds and parses ?table= room URLs cleanly', () => {
    const tableUrl = buildTableShareUrl(
      SAMPLE_TABLE,
      'https://you-and-me.pages.dev/',
    );
    const parsedUrl = new URL(tableUrl);

    expect(parsedUrl.searchParams.has('table')).toBe(true);
    const recovered = parseTableFromSearch(parsedUrl.search);
    expect(recovered).toEqual(SAMPLE_TABLE);
  });

  it('generates Google Maps, Apple Maps, Waze direction URLs and coordinate labels', () => {
    const spot = {
      name: 'Matcha Kissa Nori',
      lat: 35.6458,
      lng: 139.6976,
    };

    expect(buildGoogleDirectionsUrl(spot)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=35.6458,139.6976',
    );
    expect(buildAppleDirectionsUrl(spot)).toBe(
      'https://maps.apple.com/?daddr=35.6458,139.6976&q=Matcha%20Kissa%20Nori',
    );
    expect(buildWazeDirectionsUrl(spot)).toBe(
      'https://waze.com/ul?ll=35.6458,139.6976&navigate=yes',
    );
    expect(formatPlaceCoordinates(spot)).toBe('35.64580, 139.69760');
  });

  it('encodes and decodes compact (<450B) ?play= async draft sessions', () => {
    const playSession: PlaySessionPayload = {
      mode: 'draft',
      deck: 'cozy-15',
      areaLabel: 'Nakameguro',
      lat: 35.6455,
      lng: 139.7021,
      seed: 108,
      cardIds: ['c1', 'c2', 'c3', 'c4', 'c5'],
      turn1: {
        playerName: 'Ryan',
        doubleHeartId: 'c1',
        goldenVetoId: 'c4',
        plotTwistId: 'tw-dessert-first',
      },
      roomId: 'table-8k2m',
    };

    const url = buildPlayShareUrl(playSession, 'https://you-and-me-6yk.pages.dev/');
    expect(url.length).toBeLessThan(450);

    const parsedUrl = new URL(url);
    expect(parsedUrl.searchParams.has('play')).toBe(true);

    const recovered = parsePlayFromSearch(parsedUrl.search);
    expect(recovered).not.toBeNull();
    expect(recovered?.mode).toBe('draft');
    expect(recovered?.deck).toBe('cozy-15');
    expect(recovered?.areaLabel).toBe('Nakameguro');
    expect(recovered?.lat).toBeCloseTo(35.6455, 4);
    expect(recovered?.lng).toBeCloseTo(139.7021, 4);
    expect(recovered?.cardIds).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
    expect(recovered?.turn1).toEqual(playSession.turn1);
    expect(recovered?.roomId).toBe('table-8k2m');
  });

  it('round-trips ?play= mystery surprise sessions and handles malformed tokens safely', () => {
    const surpriseSession: PlaySessionPayload = {
      mode: 'surprise',
      deck: 'golden-hour',
      areaLabel: 'Tiong Bahru',
      lat: 1.286,
      lng: 103.8327,
      seed: 7,
      cardIds: ['s1', 's2'],
      mysteryClue: 'Warm sesame steam & quiet window booths',
      dressVibe: 'Cozy knit + walking shoes',
      stop1Name: 'Kopi Corner',
      stop2Clue: 'Stone-milled matcha two blocks south',
    };

    const url = buildPlayShareUrl(surpriseSession, 'https://you-and-me-6yk.pages.dev/');
    expect(url.length).toBeLessThan(450);

    const recovered = parsePlayFromSearch(new URL(url).search);
    expect(recovered?.mode).toBe('surprise');
    expect(recovered?.deck).toBe('golden-hour');
    expect(recovered?.mysteryClue).toBe(surpriseSession.mysteryClue);
    expect(recovered?.dressVibe).toBe(surpriseSession.dressVibe);
    expect(recovered?.stop1Name).toBe('Kopi Corner');
    expect(recovered?.stop2Clue).toBe(surpriseSession.stop2Clue);
    expect(parsePlayFromSearch('?play=not-valid!!!')).toBeNull();
    expect(parsePlayFromSearch('?invite=abc')).toBeNull();
  });

  it('round-trips cardSnapshots compactly through buildPlayShareUrl and parsePlayFromSearch', () => {
    const playWithSnapshots: PlaySessionPayload = {
      mode: 'draft',
      deck: 'rainy-sanctuary',
      areaLabel: 'Nakameguro',
      lat: 35.645512,
      lng: 139.702149,
      seed: 42,
      cardIds: ['deal-1', 'deal-2', 'deal-3'],
      cardSnapshots: [
        {
          id: 'deal-1',
          venueName: 'Matcha Kissa Nori',
          neighborhood: 'Aobadai',
          lat: 35.64584,
          lng: 139.69762,
          category: 'matcha',
          walkMins: 8,
          subtitle: 'Quiet corner tatami seats',
        },
        {
          id: 'deal-2',
          venueName: 'Menya Tsuki Ramen',
          neighborhood: 'Kami-Meguro',
          lat: 35.64321,
          lng: 139.69918,
          category: 'ramen',
          walkMins: 12,
        },
        {
          id: 'deal-3',
          venueName: 'Bistro Lueur',
          neighborhood: 'Daikanyama',
          lat: 35.64899,
          lng: 139.70341,
          category: 'fusion',
          walkMins: 6,
          subtitle: 'Candlelit wine bar & small plates',
        },
      ],
      turn1: {
        playerName: 'Ryan',
        doubleHeartId: 'deal-1',
        goldenVetoId: 'deal-2',
        plotTwistId: 'tw-window',
      },
    };

    const url = buildPlayShareUrl(playWithSnapshots);
    const parsedUrl = new URL(url);
    expect(parsedUrl.origin).toBe('https://you-and-me.pages.dev');

    const recovered = parsePlayFromSearch(parsedUrl.search);
    expect(recovered).not.toBeNull();
    expect(recovered?.cardSnapshots).toEqual([
      {
        id: 'deal-1',
        venueName: 'Matcha Kissa Nori',
        neighborhood: 'Aobadai',
        lat: 35.6458,
        lng: 139.6976,
        category: 'matcha',
        walkMins: 8,
        subtitle: 'Quiet corner tatami seats',
      },
      {
        id: 'deal-2',
        venueName: 'Menya Tsuki Ramen',
        neighborhood: 'Kami-Meguro',
        lat: 35.6432,
        lng: 139.6992,
        category: 'ramen',
        walkMins: 12,
      },
      {
        id: 'deal-3',
        venueName: 'Bistro Lueur',
        neighborhood: 'Daikanyama',
        lat: 35.649,
        lng: 139.7034,
        category: 'fusion',
        walkMins: 6,
        subtitle: 'Candlelit wine bar & small plates',
      },
    ]);
    expect(recovered?.turn1).toEqual(playWithSnapshots.turn1);
  });
});
