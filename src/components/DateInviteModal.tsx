import React, { useMemo, useState } from 'react';
import { X, Copy, CalendarPlus, Check, ExternalLink, Lock, Sparkles, Shirt } from 'lucide-react';
import type { DateInvitePayload, FontPairingKey, Place, ThemeKey } from '../types';
import { downloadDateInviteIcs } from '../utils/ics';
import { buildInviteShareUrl } from '../utils/inviteUrl';
import { buildEsriAerialTileUrl } from './PlacePhoto';

interface DateInviteModalProps {
  places: Place[];
  initialPlaceId: string;
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  onAcceptRsvp: (payload: DateInvitePayload, dateLabel: string) => void;
  onRescheduleRsvp: (payload: DateInvitePayload, dateLabel: string) => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

const VIBES = [
  'Dinner & canal walk',
  'Sunday matcha',
  'Late-night ramen',
  'Anniversary table',
];

function formatDateLabel(dateISO: string, time24: string): { dateStr: string; timeStr: string } {
  const [y, m, d] = (dateISO || '2026-12-18').split('-').map(Number);
  const dt = new Date(y || 2026, (m || 12) - 1, d || 18);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateStr = `${days[dt.getDay()]}, ${months[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;

  const [hh, mm] = (time24 || '19:30').split(':');
  const hNum = Number(hh) || 19;
  const suffix = hNum >= 12 ? 'PM' : 'AM';
  const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
  const timeStr = `${h12}:${mm || '30'} ${suffix}`;

  return { dateStr, timeStr };
}

export const DateInviteModal: React.FC<DateInviteModalProps> = ({
  places,
  initialPlaceId,
  theme,
  fontPairing,
  onAcceptRsvp,
  onRescheduleRsvp,
  onToast,
  onClose,
}) => {
  const [venueId, setVenueId] = useState(initialPlaceId || places[0]?.id || '');
  const [guestName, setGuestName] = useState('Maya');
  const [dateISO, setDateISO] = useState('2026-12-18');
  const [time24, setTime24] = useState('19:30');
  const [vibeTag, setVibeTag] = useState(VIBES[0]);
  const [personalNote, setPersonalNote] = useState(
    'Thought we could unwind by the canal and walk over for stone-milled matcha afterward.'
  );
  const [isMystery, setIsMystery] = useState(true);
  const [clueText, setClueText] = useState(
    'Follow the warm roasted aroma near the corner window — tap the wax seal once we meet.'
  );
  const [dressVibe, setDressVibe] = useState('Cozy knit & comfy walking shoes');
  const [plotTwist, setPlotTwist] = useState('Dessert Comes First');
  const [rsvpStatus, setRsvpStatus] = useState<'pending' | 'accepted' | 'reschedule'>('pending');

  const venue = useMemo(
    () => places.find((p) => p.id === venueId) || places[0],
    [places, venueId]
  );

  const payload: DateInvitePayload | null = useMemo(() => {
    if (!venue) return null;
    return {
      id: `inv-${venue.id}`,
      venueId: venue.id,
      venueName: venue.name,
      neighborhood: venue.neighborhood,
      city: venue.city,
      address: venue.address,
      lat: venue.lat,
      lng: venue.lng,
      image: buildEsriAerialTileUrl(venue.lat, venue.lng, 16),
      rating: venue.rating,
      priceLevel: venue.priceLevel,
      hostName: 'You',
      guestName: guestName.trim() || 'Maya',
      dateISO,
      time24,
      vibeTag,
      personalNote: personalNote.trim() || 'Looking forward to sharing a warm table.',
      theme,
      fontPairing,
      rsvpStatus,
      isMystery,
      clueText: isMystery ? clueText.trim() || 'Follow the warm evening glow.' : undefined,
      dressVibe: isMystery ? dressVibe.trim() || 'Cozy casual' : undefined,
      plotTwist: plotTwist.trim() || undefined,
    };
  }, [
    venue,
    guestName,
    dateISO,
    time24,
    vibeTag,
    personalNote,
    theme,
    fontPairing,
    rsvpStatus,
    isMystery,
    clueText,
    dressVibe,
    plotTwist,
  ]);

  const shareUrl = useMemo(() => (payload ? buildInviteShareUrl(payload) : ''), [payload]);
  const { dateStr, timeStr } = formatDateLabel(dateISO, time24);

  if (!venue || !payload) {
    return (
      <div
        className="modal-scrim"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dateInviteHeading"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="modal-box" style={{ maxWidth: 420 }}>
          <div className="modal-head">
            <h2 id="dateInviteHeading" className="modal-title">
              Send a Date Invite
            </h2>
            <button
              type="button"
              className="icon-close-btn"
              onClick={onClose}
              aria-label="Close Date Invite"
            >
              <X size={16} strokeWidth={1.85} />
            </button>
          </div>
          <div className="modal-body">
            <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
              Pick or search for a spot on the map first, then create a Date Invite for it.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleCopyLink = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    onToast('Standalone Date Invite link copied.');
  };

  const handleDownloadIcs = () => {
    downloadDateInviteIcs(payload, shareUrl);
    onToast('Calendar invite (.ics) downloaded.');
  };

  const handleAccept = () => {
    if (rsvpStatus === 'accepted') return;
    setRsvpStatus('accepted');
    onAcceptRsvp(payload, `${dateStr} · ${timeStr}`);
  };

  const handleReschedule = () => {
    setRsvpStatus('reschedule');
    onRescheduleRsvp(payload, `${dateStr} · ${timeStr}`);
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dateInviteHeading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box is-wide">
        <div className="modal-head">
          <div>
            <h2 id="dateInviteHeading" className="modal-title">
              Send a Date Invite
            </h2>
            <p className="modal-sub">
              Craft a keepsake stationery link (`?invite=...`) with live RSVP and .ics calendar export.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Date Invite"
          >
            <X size={16} strokeWidth={1.85} />
          </button>
        </div>

        <div className="modal-body">
          <div className="date-invite-layout">
            {/* Compose Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label" htmlFor="invVenue">
                  Venue
                </label>
                <select
                  id="invVenue"
                  className="cute-input"
                  value={venueId}
                  onChange={(e) => {
                    setVenueId(e.target.value);
                    setRsvpStatus('pending');
                  }}
                >
                  {places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.neighborhood}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="invGuest">
                  Guest Name
                </label>
                <input
                  id="invGuest"
                  className="cute-input"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="invDate">
                    Date
                  </label>
                  <input
                    id="invDate"
                    className="cute-input tabular"
                    type="date"
                    value={dateISO}
                    onChange={(e) => setDateISO(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="invTime">
                    Time
                  </label>
                  <input
                    id="invTime"
                    className="cute-input tabular"
                    type="time"
                    value={time24}
                    onChange={(e) => setTime24(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <span className="field-label">Date Mood</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {VIBES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className="craving-chip"
                      style={{
                        background: vibeTag === v ? 'var(--accent-wash)' : undefined,
                        borderColor: vibeTag === v ? 'var(--accent)' : undefined,
                        color: vibeTag === v ? 'var(--accent)' : undefined,
                      }}
                      onClick={() => setVibeTag(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="settings-card"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Lock size={14} strokeWidth={2.1} style={{ color: 'var(--accent)' }} />
                    <span>Mystery Wax Seal</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                    Hide venue name behind clues until they tap the wax seal
                  </div>
                </div>
                <label className="toggle-switch" aria-label="Enable Mystery Wax Seal">
                  <input
                    type="checkbox"
                    checked={isMystery}
                    onChange={(e) => setIsMystery(e.target.checked)}
                  />
                  <span className="toggle-track" />
                </label>
              </div>

              {isMystery && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div>
                    <label className="field-label" htmlFor="invClue">
                      Mystery Clue
                    </label>
                    <input
                      id="invClue"
                      className="cute-input"
                      type="text"
                      value={clueText}
                      onChange={(e) => setClueText(e.target.value)}
                      placeholder="Hint: Warm lanterns & roasted sesame..."
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label className="field-label" htmlFor="invDress">
                        Dress Vibe
                      </label>
                      <input
                        id="invDress"
                        className="cute-input"
                        type="text"
                        value={dressVibe}
                        onChange={(e) => setDressVibe(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="invTwist">
                        Plot Twist Stamp
                      </label>
                      <input
                        id="invTwist"
                        className="cute-input"
                        type="text"
                        value={plotTwist}
                        onChange={(e) => setPlotTwist(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="invNote">
                  Little Note
                </label>
                <textarea
                  id="invNote"
                  className="cute-textarea"
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                <button type="button" className="btn-primary" onClick={handleCopyLink}>
                  <Copy size={15} strokeWidth={2} />
                  <span>Copy Invite Link</span>
                </button>
                <button type="button" className="btn-soft" onClick={handleDownloadIcs}>
                  <CalendarPlus size={15} strokeWidth={1.9} />
                  <span>Download .ics</span>
                </button>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-soft"
                  title="Preview standalone invite page"
                >
                  <ExternalLink size={14} strokeWidth={1.9} />
                  <span>Open Page</span>
                </a>
              </div>
            </div>

            {/* Live Keepsake Stationery Card */}
            <div className="stationery-outer">
              <div className="stationery-inner">
                <div className="stationery-ribbon">
                  <span className="stationery-ribbon-title">A Little Date For Two</span>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                    {vibeTag}
                  </span>
                </div>

                <div className="stationery-photo-wrap" style={{ position: 'relative' }}>
                  <img
                    src={buildEsriAerialTileUrl(venue.lat, venue.lng, 16)}
                    alt={isMystery ? 'Frosted mystery neighborhood preview' : `Aerial map of ${venue.name}`}
                    width={420}
                    height={150}
                    className={`stationery-photo${isMystery ? ' is-frosted' : ''}`}
                  />
                  {isMystery && (
                    <div className="mystery-cloud-overlay">
                      <span className="mystery-cloud-pill">
                        <Lock size={12} strokeWidth={2.2} />
                        <span>Wax-Sealed Mystery Destination</span>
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
                    <div style={{ minWidth: 0 }}>
                      <h3 className="place-card-title" style={{ fontSize: 22 }}>
                        {isMystery ? 'Wax-Sealed Mystery Spot' : venue.name}
                      </h3>
                      <div style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                        Invitation for {guestName.trim() || 'Maya'}
                      </div>
                    </div>

                    <div
                      className={`wax-seal-badge${rsvpStatus === 'accepted' ? ' is-accepted' : ''}`}
                      title="Keepsake wax seal"
                    >
                      <img
                        src="/images/date-seal.png"
                        alt="You and Me wax seal"
                        width={58}
                        height={58}
                        className="wax-seal-img"
                      />
                    </div>
                  </div>

                  {isMystery && (
                    <div className="mystery-clue-box" style={{ marginTop: 2 }}>
                      <div className="mystery-clue-kicker">Envelope Clue</div>
                      <p className="mystery-clue-quote">"{clueText}"</p>
                      <div className="mystery-dress-row">
                        <Shirt size={13} strokeWidth={2} />
                        <span>Dress vibe: {dressVibe}</span>
                      </div>
                      {plotTwist.trim() && (
                        <div className="mystery-twist-tag">
                          <Sparkles size={12} strokeWidth={2} />
                          <span>Twist: {plotTwist}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="stationery-meta-grid tabular">
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                        Date
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 700 }}>{dateStr}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                        Time
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 700 }}>{timeStr}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                        Neighborhood
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 700 }}>{venue.neighborhood}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
                        Walk &amp; Tier
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 700 }}>
                        {venue.walkMins} min · {venue.priceLevel}
                      </div>
                    </div>
                  </div>

                  <p className="place-quote" style={{ fontSize: 15 }}>
                    "{personalNote.trim() || 'Looking forward to sharing a warm table.'}"
                  </p>

                  {rsvpStatus === 'accepted' ? (
                    <div className="stationery-stamp">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Check size={16} strokeWidth={2.4} />
                        <span>Accepted · Added to Our Dates</span>
                      </span>
                      <span className="tabular">{timeStr}</span>
                    </div>
                  ) : rsvpStatus === 'reschedule' ? (
                    <div
                      className="stationery-stamp"
                      style={{
                        borderColor: 'var(--accent)',
                        background: 'var(--accent-wash)',
                        color: 'var(--accent)',
                      }}
                    >
                      <span>Suggested a new time</span>
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ height: 32 }}
                        onClick={handleAccept}
                      >
                        Accept Instead
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-primary btn-flex"
                        onClick={handleAccept}
                      >
                        Count me in
                      </button>
                      <button
                        type="button"
                        className="btn-soft"
                        onClick={handleReschedule}
                      >
                        Suggest another time
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
