import type { DateInvitePayload } from '../types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatLocalStamp(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function parseIntInRange(
  raw: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return fallback;
  return n;
}

function parseInviteStartDate(dateISO?: string, time24?: string): Date {
  const [yearStr, monthStr, dayStr] = (dateISO || '2026-12-18').split('-');
  const [hourStr, minStr] = (time24 || '19:30').split(':');

  const year = parseIntInRange(yearStr, 1970, 9999, 2026);
  const month = parseIntInRange(monthStr, 1, 12, 12);
  const day = parseIntInRange(dayStr, 1, 31, 18);
  const hour = parseIntInRange(hourStr, 0, 23, 19);
  const minute = parseIntInRange(minStr, 0, 59, 30);

  return new Date(year, month - 1, day, hour, minute, 0);
}

/**
 * Generates an RFC 5545 compliant .ics calendar event string for a Date Invite.
 */
export function buildDateInviteIcs(
  invite: DateInvitePayload,
  inviteUrl?: string,
  durationMinutes = 120
): string {
  const start = parseInviteStartDate(invite.dateISO, invite.time24);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  const now = new Date();

  const summary = `Date at ${invite.venueName} (${invite.vibeTag || 'Table for Two'})`;
  const location = invite.address
    ? `${invite.venueName}, ${invite.address}`
    : `${invite.venueName}, ${invite.neighborhood}, ${invite.city}`;

  const descLines = [
    `Table for Two with ${invite.guestName || 'you'}`,
    invite.personalNote ? `Note: ${invite.personalNote}` : '',
    `Neighborhood: ${invite.neighborhood}, ${invite.city}`,
    inviteUrl ? `Invite link: ${inviteUrl}` : '',
    'Created with You & Me',
  ].filter(Boolean);

  const uid = `${invite.id || 'you-and-me-date'}-${start.getTime()}@youandme.app`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//You & Me//Date Invite//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcStamp(now)}`,
    `DTSTART:${formatLocalStamp(start)}`,
    `DTEND:${formatLocalStamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `GEO:${invite.lat.toFixed(6)};${invite.lng.toFixed(6)}`,
    `DESCRIPTION:${escapeIcsText(descLines.join('\n'))}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Triggers a clean client-side download of the generated .ics file.
 */
export function downloadDateInviteIcs(
  invite: DateInvitePayload,
  inviteUrl?: string
): string {
  const icsContent = buildDateInviteIcs(invite, inviteUrl);
  const slug = invite.venueName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `you-and-me-${slug || 'date'}.ics`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return icsContent;
}

/**
 * Builds a Google Calendar web quick-add URL as a companion to .ics download.
 */
export function buildGoogleCalendarUrl(
  invite: DateInvitePayload,
  inviteUrl?: string,
  durationMinutes = 120
): string {
  const start = parseInviteStartDate(invite.dateISO, invite.time24);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Date at ${invite.venueName}`,
    dates: `${formatLocalStamp(start)}/${formatLocalStamp(end)}`,
    location: invite.address || `${invite.venueName}, ${invite.neighborhood}`,
    details: [invite.personalNote, inviteUrl].filter(Boolean).join('\n\n'),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
