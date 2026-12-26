import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Share2, CalendarPlus, ExternalLink, Lock, MapPin } from 'lucide-react';
import type { DateInvitePayload, DateStop2, FontPairingKey, Place, ThemeKey } from '../types';
import { downloadDateInviteIcs } from '../utils/ics';
import { buildInviteShareUrl } from '../utils/inviteUrl';
import { shareOrCopyLink } from '../utils/share';
import { buildEsriAerialTileUrl } from '../services/photoVault';

interface DateInviteModalProps {
  places: Place[];
  initialPlaceId: string;
  initialPlotTwist?: string;
  initialStop2?: DateStop2;
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  onToast: (message: string) => void;
  onClose: () => void;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDateLabel(dateISO: string, time24: string): { dateStr: string; timeStr: string } {
  const [y, m, d] = (dateISO || todayIso()).split('-').map(Number);
  const dt = new Date(y || 2026, (m || 12) - 1, d || 18);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateStr = `${days[dt.getDay()]}, ${months[dt.getMonth()]} ${dt.getDate()}`;

  const [hh, mm] = (time24 || '19:30').split(':');
  const parsedH = hh !== undefined && hh.trim() !== '' ? Number(hh) : NaN;
  const hNum = Number.isInteger(parsedH) && parsedH >= 0 && parsedH <= 23 ? parsedH : 19;
  const parsedM = mm !== undefined && mm.trim() !== '' ? Number(mm) : NaN;
  const mNum = Number.isInteger(parsedM) && parsedM >= 0 && parsedM <= 59 ? parsedM : 30;
  const suffix = hNum >= 12 ? 'PM' : 'AM';
  const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
  return { dateStr, timeStr: `${h12}:${String(mNum).padStart(2, '0')} ${suffix}` };
}

export const DateInviteModal: React.FC<DateInviteModalProps> = ({
  places,
  initialPlaceId,
  initialPlotTwist,
  initialStop2,
  theme,
  fontPairing,
  onToast,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [venueId, setVenueId] = useState(initialPlaceId || places[0]?.id || '');
  const [dateISO, setDateISO] = useState(todayIso());
  const [time24, setTime24] = useState('19:30');
  const [isMystery, setIsMystery] = useState(true);
  const [clueText, setClueText] = useState(
    'Dress cozy and bring your appetite — tap the wax seal when we meet.'
  );
  const [personalNote, setPersonalNote] = useState(() =>
    initialStop2
      ? `Looking forward to spending tonight with you. Stop 2 afterward: ${initialStop2.venueName} (${initialStop2.walkMinsFromStop1} min walk)`
      : 'Looking forward to spending tonight with you.'
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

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
      hostName: 'Someone special',
      guestName: 'you',
      dateISO,
      time24,
      vibeTag: isMystery ? 'Surprise Date' : 'Date Invite',
      personalNote: personalNote.trim() || 'Looking forward to sharing a warm table.',
      theme,
      fontPairing,
      rsvpStatus: 'pending',
      isMystery,
      clueText: isMystery ? clueText.trim() || 'Tap the wax seal to reveal our spot.' : undefined,
      plotTwist: initialPlotTwist,
    };
  }, [venue, dateISO, time24, isMystery, clueText, personalNote, theme, fontPairing, initialPlotTwist]);

  const shareUrl = useMemo(() => (payload ? buildInviteShareUrl(payload) : ''), [payload]);
  const { dateStr, timeStr } = formatDateLabel(dateISO, time24);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const el = dialogRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  if (!venue || !payload) return null;

  const handleShareInviteLink = async () => {
    const outcome = await shareOrCopyLink({
      title: isMystery ? 'You have a surprise date invite!' : `Date invite: ${venue.name}`,
      text: isMystery
        ? `Tap the wax seal to reveal our date spot for ${dateStr} at ${timeStr}.`
        : `Join me at ${venue.name} on ${dateStr} at ${timeStr}.`,
      url: shareUrl,
    });
    if (outcome === 'shared') {
      onToast(
        isMystery
          ? 'Shared wax-sealed surprise invite!'
          : 'Shared date invite!'
      );
    } else if (outcome === 'copied') {
      onToast(
        isMystery
          ? 'Wax-sealed surprise invite link copied!'
          : 'Date invite link copied!'
      );
    } else if (outcome === 'failed') {
      onToast('Could not share invite link — try copying the preview URL.');
    }
  };

  const handleDownloadIcs = () => {
    downloadDateInviteIcs(payload, shareUrl);
    onToast('Calendar invite (.ics) downloaded.');
  };

  return (
    <dialog
      ref={dialogRef}
      className="native-modal-dialog is-wide"
      aria-labelledby="dateInviteHeading"
      {...({ closedby: 'any' } as Record<string, string>)}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="native-modal-inner">
        <div className="modal-head">
          <div>
            <h1 id="dateInviteHeading" className="modal-title">
              Send Surprise Invite
            </h1>
            <p className="modal-sub">
              Send a wax-sealed link they can open in any browser, or add it straight to your calendar.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            style={{ width: 40, height: 40 }}
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="date-invite-layout">
            {/* Simple Compose Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {places.length > 1 && (
                <div>
                  <label className="field-label" htmlFor="invVenue">
                    Spot
                  </label>
                  <select
                    id="invVenue"
                    className="cute-input"
                    style={{ minHeight: 44 }}
                    value={venueId}
                    onChange={(e) => setVenueId(e.target.value)}
                  >
                    {places.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.neighborhood}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="invDate">
                    Date
                  </label>
                  <input
                    id="invDate"
                    className="cute-input tabular"
                    style={{ minHeight: 44 }}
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
                    style={{ minHeight: 44 }}
                    type="time"
                    value={time24}
                    onChange={(e) => setTime24(e.target.value)}
                  />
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
                  <div style={{ fontWeight: 700, fontSize: 15 }}>Keep spot a secret</div>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                    Partner taps the wax seal to reveal where you are going
                  </div>
                </div>
                <label className="toggle-switch" aria-label="Keep spot a secret">
                  <input
                    type="checkbox"
                    checked={isMystery}
                    onChange={(e) => setIsMystery(e.target.checked)}
                  />
                  <span className="toggle-track" />
                </label>
              </div>

              {isMystery && (
                <div>
                  <label className="field-label" htmlFor="invClue">
                    Clue for Your Partner
                  </label>
                  <input
                    id="invClue"
                    className="cute-input"
                    style={{ minHeight: 44 }}
                    type="text"
                    value={clueText}
                    onChange={(e) => setClueText(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="invNote">
                  Short Note
                </label>
                <textarea
                  id="invNote"
                  className="cute-textarea"
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 48, flex: 1 }}
                  autoFocus
                  onClick={() => void handleShareInviteLink()}
                >
                  <Share2 size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Share Invite Link</span>
                </button>
                <button
                  type="button"
                  className="btn-soft"
                  style={{ minHeight: 48 }}
                  onClick={handleDownloadIcs}
                >
                  <CalendarPlus size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span>Add to Calendar (.ics)</span>
                </button>
              </div>

              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="simple-quiet-link"
                style={{ alignSelf: 'flex-start' }}
              >
                <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                <span>Preview invite page</span>
              </a>
            </div>

            {/* Clean Wax-Sealed Stationery Preview */}
            <div className="stationery-outer">
              <div className="stationery-inner">
                <div className="stationery-ribbon">
                  <span className="stationery-ribbon-title">
                    {isMystery ? 'A Surprise Date For Two' : 'A Little Date For Two'}
                  </span>
                  <span className="tabular" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                    {dateStr} · {timeStr}
                  </span>
                </div>

                <div className="stationery-photo-wrap" style={{ position: 'relative' }}>
                  <img
                    src={buildEsriAerialTileUrl(venue.lat, venue.lng, 16)}
                    alt=""
                    width={420}
                    height={150}
                    className={`stationery-photo${isMystery ? ' is-frosted' : ''}`}
                  />
                  {isMystery && (
                    <div className="mystery-cloud-overlay">
                      <span className="mystery-cloud-pill">
                        <Lock size={13} strokeWidth={2.1} aria-hidden="true" />
                        <span>Tap wax seal to reveal spot</span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="stationery-body">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ minWidth: 0 }}>
                      <h2 className="place-card-title" style={{ fontSize: 22 }}>
                        {isMystery ? 'Surprise Destination' : venue.name}
                      </h2>
                      <div style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                        Near {venue.neighborhood}
                      </div>
                    </div>
                    <div className="wax-seal-badge is-accepted">
                      <img
                        src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                        alt=""
                        width={58}
                        height={58}
                        className="wax-seal-img"
                      />
                    </div>
                  </div>

                  {initialStop2 && (
                    <div className="venue-meta-chips">
                      <span className="venue-meta-chip">
                        <MapPin size={12} strokeWidth={2} aria-hidden="true" />
                        <span>
                          Stop 2 · {initialStop2.venueName} ({initialStop2.walkMinsFromStop1} min walk)
                        </span>
                      </span>
                    </div>
                  )}

                  {isMystery && (
                    <div className="mystery-clue-box">
                      <div className="mystery-clue-kicker">Clue</div>
                      <p className="mystery-clue-quote">"{clueText}"</p>
                    </div>
                  )}

                  <p className="place-quote" style={{ fontSize: 15 }}>
                    "{personalNote.trim() || 'Looking forward to sharing a warm table.'}"
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
