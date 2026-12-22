import React, { useState } from 'react';
import {
  Clock,
  Navigation,
  MapPin,
  Shirt,
  Sparkles,
  Camera,
  Check,
  Unlock,
} from 'lucide-react';
import type { MysteryTrailStop, Place } from '../types';
import { buildEsriAerialTileUrl } from './PlacePhoto';
import { DirectionsMenu } from './DirectionsMenu';

interface MysterySealEnvelopeProps {
  stop: MysteryTrailStop;
  plotTwist?: string;
  compact?: boolean;
  onUnseal: (stopId: string) => void;
  onOpenStamp?: () => void;
  onToast?: (msg: string) => void;
}

export const MysterySealEnvelope: React.FC<MysterySealEnvelopeProps> = ({
  stop,
  plotTwist,
  compact = false,
  onUnseal,
  onOpenStamp,
  onToast,
}) => {
  const [cracking, setCracking] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);

  const handleCrackSeal = () => {
    if (!stop.sealed || cracking) return;
    setCracking(true);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(24);
      } catch {
        // Ignore unsupported haptics
      }
    }
    window.setTimeout(() => {
      setCracking(false);
      onUnseal(stop.id);
    }, 360);
  };

  const aerialUrl = buildEsriAerialTileUrl(stop.lat, stop.lng, 16);

  // Lightweight Place adapter for DirectionsMenu once unsealed
  const directionsPlace: Place = {
    id: stop.placeId || stop.id,
    name: stop.venueName,
    neighborhood: stop.neighborhood,
    city: '',
    address: stop.address || stop.neighborhood,
    lat: stop.lat,
    lng: stop.lng,
    rating: 4.8,
    reviewCount: 0,
    priceLevel: '$$',
    walkMins: stop.walkMins,
    openUntil: '22:30',
    category: 'bistro',
    image: aerialUrl,
    quote: stop.clueText,
    specialties: [],
    vibeTags: [],
    matchScore: 98,
    consensusCount: 2,
    socialProofs: {
      maps: { label: '', snippet: '' },
      xhs: { label: '', snippet: '' },
      tiktok: { label: '', snippet: '' },
      instagram: { label: '', snippet: '' },
      facebook: { label: '', snippet: '' },
    },
  };

  return (
    <article
      className={`mystery-envelope-card${stop.sealed ? ' is-sealed' : ' is-opened'}${cracking ? ' is-cracking' : ''}${compact ? ' is-compact' : ''}`}
      aria-live="polite"
    >
      <div className="mystery-envelope-ribbon">
        <span className="mystery-stop-badge tabular">
          Stop {stop.stopNumber === 1 ? 'I' : 'II'} · {stop.label}
        </span>
        <span className="mystery-walk-pill tabular">
          <Clock size={12} strokeWidth={2.1} />
          <span>{stop.walkMins} min walk</span>
        </span>
      </div>

      {/* Blurred / Unblurred $0 Esri Aerial Peek */}
      <div className="mystery-aerial-frame">
        <img
          src={aerialUrl}
          alt={stop.sealed ? 'Frosted mystery neighborhood preview' : `Aerial view of ${stop.venueName}`}
          width={360}
          height={116}
          className={`mystery-aerial-img${stop.sealed ? ' is-frosted' : ''}`}
        />
        {stop.sealed ? (
          <div className="mystery-cloud-overlay">
            <span className="mystery-cloud-pill">
              <Sparkles size={13} strokeWidth={2} />
              <span>Frosted Mystery Zone · ~300m radius</span>
            </span>
          </div>
        ) : (
          <div className="mystery-unsealed-badge">
            <Unlock size={12} strokeWidth={2.2} />
            <span>Seal Broken</span>
          </div>
        )}
      </div>

      {stop.sealed ? (
        <div className="mystery-sealed-body">
          <div className="mystery-envelope-flap" aria-hidden="true" />

          <div className="mystery-clue-box">
            <div className="mystery-clue-kicker">Envelope Clue</div>
            <p className="mystery-clue-quote">"{stop.clueText}"</p>
            <div className="mystery-dress-row">
              <Shirt size={14} strokeWidth={1.9} />
              <span>Dress vibe: {stop.dressVibe}</span>
            </div>
            {plotTwist && (
              <div className="mystery-twist-tag">
                <Sparkles size={13} strokeWidth={2} />
                <span>Plot Twist: {plotTwist}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="wax-crack-trigger"
            onClick={handleCrackSeal}
            aria-label={`Break wax seal to reveal Stop ${stop.stopNumber}`}
          >
            <span className={`wax-crack-medallion${cracking ? ' is-cracking' : ''}`}>
              <img
                src="/images/date-seal.png"
                alt="Wax seal"
                width={58}
                height={58}
                className="wax-seal-img"
              />
              {cracking && (
                <svg
                  className="wax-crack-lines"
                  viewBox="0 0 64 64"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20 L30 31 L24 44 L48 52 M30 31 L48 16"
                    fill="none"
                    stroke="#FFF7F5"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </span>
            <span className="wax-crack-copy">
              <strong>{cracking ? 'Breaking Wax Seal...' : 'Tap Wax Seal to Reveal'}</strong>
              <span>Unseals venue name &amp; walking route</span>
            </span>
          </button>
        </div>
      ) : (
        <div className="mystery-revealed-body">
          <div className="mystery-revealed-head">
            <div>
              <h4 className="mystery-revealed-title">{stop.venueName}</h4>
              <div className="mystery-revealed-sub">
                <MapPin size={13} strokeWidth={2} />
                <span>
                  {stop.neighborhood}
                  {stop.address && stop.address !== stop.neighborhood ? ` · ${stop.address}` : ''}
                </span>
              </div>
            </div>
            <span className="mystery-stamped-check" aria-label="Unsealed">
              <Check size={15} strokeWidth={2.5} />
            </span>
          </div>

          {plotTwist && (
            <div className="mystery-twist-tag">
              <Sparkles size={13} strokeWidth={2} />
              <span>Active Twist: {plotTwist}</span>
            </div>
          )}

          <div className="mystery-revealed-actions">
            <div className="directions-anchor">
              <button
                type="button"
                className="btn-primary"
                style={{ height: 35, padding: '0 13px', fontSize: 13.5 }}
                aria-expanded={directionsOpen}
                onClick={() => setDirectionsOpen((v) => !v)}
              >
                <Navigation size={14} strokeWidth={2.1} />
                <span>Directions</span>
              </button>
              {directionsOpen && (
                <DirectionsMenu
                  place={directionsPlace}
                  onCopyCoords={(coords) => onToast?.(`Copied coordinates (${coords}).`)}
                  onClose={() => setDirectionsOpen(false)}
                />
              )}
            </div>

            {onOpenStamp && (
              <button
                type="button"
                className="btn-soft is-accent"
                style={{ height: 35, padding: '0 13px', fontSize: 13.5 }}
                onClick={onOpenStamp}
              >
                <Camera size={14} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                <span>Stamp Polaroid</span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
