import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  MapPin,
  ArrowLeft,
  ExternalLink,
  Lock,
  Sparkles,
  Shirt,
} from 'lucide-react';
import type { DateInvitePayload } from '../types';
import { downloadDateInviteIcs } from '../utils/ics';
import { buildAppleMapsUrl, buildGoogleMapsUrl } from '../utils/inviteUrl';
import { buildEsriAerialTileUrl } from '../services/photoVault';

interface StandaloneInviteViewProps {
  invite: DateInvitePayload;
  onOpenFullApp: () => void;
}

function getRsvpStorageKey(inviteId: string): string {
  return `you_and_me.v1.rsvp.${inviteId}`;
}

function loadPersistedRsvp(inviteId: string): 'accepted' | 'reschedule' | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = window.localStorage.getItem(getRsvpStorageKey(inviteId));
    return saved === 'accepted' || saved === 'reschedule' ? saved : null;
  } catch {
    return null;
  }
}

function persistRsvp(inviteId: string, status: 'accepted' | 'reschedule'): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getRsvpStorageKey(inviteId), status);
  } catch {
    // Ignore storage write errors in restricted browsing contexts
  }
}

function formatDateHeading(dateISO: string, time24: string): { dateStr: string; timeStr: string } {
  const [y, m, d] = (dateISO || '2026-12-18').split('-').map(Number);
  const dt = new Date(y || 2026, (m || 12) - 1, d || 18);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateStr = `${days[dt.getDay()]}, ${months[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;

  const [hh, mm] = (time24 || '19:30').split(':');
  const parsedH = hh !== undefined && hh.trim() !== '' ? Number(hh) : NaN;
  const hNum = Number.isInteger(parsedH) && parsedH >= 0 && parsedH <= 23 ? parsedH : 19;
  const parsedM = mm !== undefined && mm.trim() !== '' ? Number(mm) : NaN;
  const mNum = Number.isInteger(parsedM) && parsedM >= 0 && parsedM <= 59 ? parsedM : 30;
  const suffix = hNum >= 12 ? 'PM' : 'AM';
  const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
  return { dateStr, timeStr: `${h12}:${String(mNum).padStart(2, '0')} ${suffix}` };
}

export const StandaloneInviteView: React.FC<StandaloneInviteViewProps> = ({
  invite,
  onOpenFullApp,
}) => {
  const [rsvp, setRsvp] = useState<'pending' | 'accepted' | 'reschedule'>(
    () => loadPersistedRsvp(invite.id) ?? invite.rsvpStatus ?? 'pending'
  );
  const [copiedReply, setCopiedReply] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  const [sealed, setSealed] = useState<boolean>(Boolean(invite.isMystery));
  const [cracking, setCracking] = useState(false);

  useEffect(() => {
    setRsvp(loadPersistedRsvp(invite.id) ?? invite.rsvpStatus ?? 'pending');
    setCopiedReply(false);
  }, [invite.id, invite.rsvpStatus]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const { dateStr, timeStr } = formatDateHeading(invite.dateISO, invite.time24);
  const appleMapsUrl = buildAppleMapsUrl(invite.venueName, invite.lat, invite.lng);
  const googleMapsUrl = buildGoogleMapsUrl(invite.venueName, invite.lat, invite.lng);
  const aerialUrl = buildEsriAerialTileUrl(invite.lat, invite.lng, 16);

  const handleSelectRsvp = (status: 'accepted' | 'reschedule') => {
    setRsvp(status);
    persistRsvp(invite.id, status);
    setCopiedReply(false);
  };

  const handleCopyRsvpReply = () => {
    const spotLabel = sealed ? 'our mystery date' : invite.venueName;
    const replyText =
      rsvp === 'accepted'
        ? `Count me in for ${spotLabel} on ${dateStr} at ${timeStr}!`
        : `I'd love to do ${spotLabel} — could we pick another time instead of ${dateStr} at ${timeStr}?`;

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(replyText).catch(() => {});
    }
    setCopiedReply(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedReply(false);
      copiedTimerRef.current = null;
    }, 2000);
  };

  const handleCrackSeal = () => {
    if (!sealed || cracking) return;
    setCracking(true);
    window.setTimeout(() => {
      setCracking(false);
      setSealed(false);
    }, 380);
  };

  return (
    <main className="standalone-page">
      <div className="brand-lockup">
        <div className="brand-medallion">
          <img
            src={`${import.meta.env.BASE_URL}images/icon-192.png`}
            alt="You and Me emblem"
            width={36}
            height={36}
            className="brand-emblem-img"
          />
        </div>
        <span className="brand-wordmark">You &amp; Me</span>
      </div>

      <div className="standalone-card-wrap">
        <div className="stationery-outer">
          <div className="stationery-inner">
            <div className="stationery-ribbon">
              <span className="stationery-ribbon-title">
                {sealed ? 'A Wax-Sealed Mystery Date' : 'A Little Date For Two'}
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                {invite.vibeTag}
              </span>
            </div>

            <div className="stationery-photo-wrap" style={{ height: 185, position: 'relative' }}>
              <img
                src={aerialUrl}
                alt={sealed ? 'Frosted mystery area preview' : `Aerial view of ${invite.venueName}`}
                width={500}
                height={185}
                className={`stationery-photo${sealed ? ' is-frosted' : ''}`}
              />
              {sealed && (
                <div className="mystery-cloud-overlay">
                  <span className="mystery-cloud-pill">
                    <Lock size={13} strokeWidth={2.2} />
                    <span>Frosted Mystery Stop · Near {invite.neighborhood}</span>
                  </span>
                </div>
              )}
            </div>

            <div className="stationery-body">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <h1 className="place-card-title" style={{ fontSize: 25 }}>
                    {sealed ? 'Mystery Destination Sealed' : invite.venueName}
                  </h1>
                  <p style={{ fontSize: 15, color: 'var(--ink-secondary)' }}>
                    {invite.hostName} invited {invite.guestName}
                  </p>
                </div>

                <div className={`wax-seal-badge${rsvp === 'accepted' ? ' is-accepted' : ''}`}>
                  <img
                    src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                    alt="You and Me wax seal"
                    width={58}
                    height={58}
                    className="wax-seal-img"
                  />
                </div>
              </div>

              {sealed && (
                <div className="mystery-clue-box">
                  <div className="mystery-clue-kicker">Clue Inside the Envelope</div>
                  <p className="mystery-clue-quote">
                    "{invite.clueText || 'Meet near the neighborhood midpoint — tap the seal when you are ready to reveal our table.'}"
                  </p>
                  {invite.dressVibe && (
                    <div className="mystery-dress-row">
                      <Shirt size={14} strokeWidth={2} />
                      <span>Dress vibe: {invite.dressVibe}</span>
                    </div>
                  )}
                  {invite.plotTwist && (
                    <div className="mystery-twist-tag">
                      <Sparkles size={13} strokeWidth={2} />
                      <span>Date Idea: {invite.plotTwist}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    className="wax-crack-trigger"
                    style={{ marginTop: 8 }}
                    onClick={handleCrackSeal}
                  >
                    <span className={`wax-crack-medallion${cracking ? ' is-cracking' : ''}`}>
                      <img
                        src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                        alt="Tap to crack wax seal"
                        width={54}
                        height={54}
                        className="wax-seal-img"
                      />
                    </span>
                    <span className="wax-crack-copy">
                      <strong>{cracking ? 'Breaking Wax Seal...' : 'Break Wax Seal to Reveal'}</strong>
                      <span>Unlocks exact spot &amp; map directions</span>
                    </span>
                  </button>
                </div>
              )}

              <div className="stationery-meta-grid tabular">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                    Date
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{dateStr}</div>
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                    Time
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{timeStr}</div>
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                    Neighborhood
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    {invite.neighborhood}
                    {invite.city ? `, ${invite.city}` : ''}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                    {invite.plotTwist ? 'Date Idea' : 'Tier'}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    {invite.plotTwist || invite.priceLevel}
                  </div>
                </div>
              </div>

              <p className="place-quote">"{invite.personalNote}"</p>

              {rsvp === 'accepted' ? (
                <div className="stationery-stamp">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Check size={16} strokeWidth={2.4} />
                    <span>Accepted · Added to Our Dates</span>
                  </span>
                  <span className="tabular">{timeStr}</span>
                </div>
              ) : rsvp === 'reschedule' ? (
                <div
                  className="stationery-stamp"
                  style={{
                    borderColor: 'var(--accent)',
                    background: 'var(--accent-wash)',
                    color: 'var(--accent)',
                  }}
                >
                  <span>Requested another time</span>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 32 }}
                    onClick={() => handleSelectRsvp('accepted')}
                  >
                    Count me in
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-primary btn-flex"
                    onClick={() => handleSelectRsvp('accepted')}
                  >
                    Count me in
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    onClick={() => handleSelectRsvp('reschedule')}
                  >
                    Suggest another time
                  </button>
                </div>
              )}

              {(rsvp === 'accepted' || rsvp === 'reschedule') && (
                <button
                  type="button"
                  className="btn-soft"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={handleCopyRsvpReply}
                >
                  {copiedReply ? (
                    <>
                      <Check size={15} strokeWidth={2.2} aria-hidden="true" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
                      <span>Copy RSVP reply for {invite.hostName || 'your host'}</span>
                    </>
                  )}
                </button>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn-soft"
                  onClick={() => downloadDateInviteIcs(invite, window.location.href)}
                >
                  <CalendarPlus size={15} strokeWidth={1.9} />
                  <span>Add to Calendar (.ics)</span>
                </button>
                {!sealed && (
                  <>
                    <a href={appleMapsUrl} target="_blank" rel="noreferrer" className="btn-soft">
                      <MapPin size={15} strokeWidth={1.9} />
                      <span>Apple Maps</span>
                    </a>
                    <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="btn-soft">
                      <ExternalLink size={14} strokeWidth={1.9} />
                      <span>Google Maps</span>
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <button type="button" className="btn-soft" onClick={onOpenFullApp}>
        <ArrowLeft size={15} strokeWidth={2} />
        <span>Explore Date Spots on You &amp; Me</span>
      </button>
    </main>
  );
};
