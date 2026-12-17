import { describe, expect, it } from 'vitest';
import type { DateInvitePayload, TableRoomPayload } from '../../types';
import {
  buildAppleDirectionsUrl,
  buildGoogleDirectionsUrl,
  buildInviteShareUrl,
  buildTableShareUrl,
  buildWazeDirectionsUrl,
  decodeBase64Url,
  encodeBase64Url,
  formatPlaceCoordinates,
  parseInviteFromSearch,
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
});
