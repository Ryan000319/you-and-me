import { describe, expect, it } from 'vitest';
import type { DateInvitePayload } from '../../types';
import { buildDateInviteIcs, buildGoogleCalendarUrl } from '../ics';

const SAMPLE_INVITE: DateInvitePayload = {
  id: 'inv-test-1',
  venueId: 'matcha-kissa-nori',
  venueName: 'Matcha Kissa Nori',
  neighborhood: 'Nakameguro Canal',
  city: 'Tokyo',
  address: '1-18-4 Aobadai, Meguro-ku; Tokyo',
  lat: 35.6458,
  lng: 139.6976,
  image: '/images/foods/matcha.jpg',
  rating: 4.9,
  priceLevel: '$$',
  hostName: 'Ryan',
  guestName: 'Maya',
  dateISO: '2026-12-18',
  time24: '19:30',
  vibeTag: 'Cozy, Candlelit; Canal',
  personalNote: 'Bring a warm coat,\nlet us walk by the canal; see you soon\\!',
  theme: 'patisserie',
  fontPairing: 'quicksand',
  rsvpStatus: 'pending',
};

describe('ics utilities', () => {
  it('generates a valid RFC 5545 VCALENDAR with CRLF line endings', () => {
    const ics = buildDateInviteIcs(
      SAMPLE_INVITE,
      'https://you-and-me.pages.dev/?invite=abc123',
      90,
    );

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('END:VEVENT\r\n');
    expect(ics).toContain('DTSTART:20261218T193000\r\n');
    expect(ics).toContain('DTEND:20261218T210000\r\n');
    expect(ics).toContain('GEO:35.645800;139.697600\r\n');
    expect(ics).toContain('STATUS:CONFIRMED\r\n');
  });

  it('escapes commas, semicolons, backslashes, and newlines in ICS fields', () => {
    const ics = buildDateInviteIcs(SAMPLE_INVITE);

    expect(ics).toContain(
      'SUMMARY:Date at Matcha Kissa Nori (Cozy\\, Candlelit\\; Canal)\r\n',
    );
    expect(ics).toContain(
      'LOCATION:Matcha Kissa Nori\\, 1-18-4 Aobadai\\, Meguro-ku\\; Tokyo\r\n',
    );
    expect(ics).toContain(
      'Note: Bring a warm coat\\,\\nlet us walk by the canal\\; see you soon\\\\!',
    );
  });

  it('builds a Google Calendar quick-add template URL', () => {
    const url = buildGoogleCalendarUrl(
      SAMPLE_INVITE,
      'https://you-and-me.pages.dev/?invite=abc123',
      120,
    );
    const parsed = new URL(url);

    expect(parsed.origin).toBe('https://calendar.google.com');
    expect(parsed.pathname).toBe('/calendar/render');
    expect(parsed.searchParams.get('action')).toBe('TEMPLATE');
    expect(parsed.searchParams.get('text')).toBe('Date at Matcha Kissa Nori');
    expect(parsed.searchParams.get('dates')).toBe(
      '20261218T193000/20261218T213000',
    );
    expect(parsed.searchParams.get('location')).toBe(SAMPLE_INVITE.address);
    expect(parsed.searchParams.get('details')).toContain(
      'https://you-and-me.pages.dev/?invite=abc123',
    );
  });
});
