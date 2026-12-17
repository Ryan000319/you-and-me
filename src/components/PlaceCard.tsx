import React, { useEffect, useState } from 'react';
import {
  Star,
  Heart,
  Award,
  Mail,
  X,
  Navigation,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquareHeart,
  Globe,
  Phone,
  MapPin,
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import type { Place, SocialSourceKey } from '../types';
import { DirectionsMenu } from './DirectionsMenu';
import { PlacePhoto } from './PlacePhoto';

interface PlaceCardProps {
  place: Place;
  enabledSources: SocialSourceKey[];
  compact?: boolean;
  onClose?: () => void;
  onToggleSave: (placeId: string) => void;
  onToggleStamp: (placeId: string) => void;
  onOpenDateInvite: (placeId: string) => void;
  onAskAboutPlace?: (place: Place) => void;
  onToast: (msg: string) => void;
}

const SHORT_SOURCE_LABELS: Record<SocialSourceKey, string> = {
  maps: 'Maps',
  xhs: 'XHS',
  tiktok: 'TikTok',
  instagram: 'IG',
  facebook: 'FB',
};

function buildLookupUrl(place: Place, source: SocialSourceKey): string {
  const existing = place.socialProofs[source]?.url;
  if (existing && /^https?:\/\//i.test(existing)) {
    return existing;
  }
  const q = encodeURIComponent(`${place.name} ${place.city}`.trim());
  switch (source) {
    case 'maps':
      return `https://www.google.com/maps/search/?api=1&query=${q}`;
    case 'tiktok':
      return `https://www.tiktok.com/search?q=${q}`;
    case 'xhs':
      return `https://www.xiaohongshu.com/search_result?keyword=${q}`;
    case 'instagram':
      return `https://www.instagram.com/explore/search/keyword/?q=${q}`;
    case 'facebook':
      return `https://www.facebook.com/search/top?q=${q}`;
  }
}

export const PlaceCard: React.FC<PlaceCardProps> = ({
  place,
  enabledSources,
  compact = false,
  onClose,
  onToggleSave,
  onToggleStamp,
  onOpenDateInvite,
  onAskAboutPlace,
  onToast,
}) => {
  const [whyOpen, setWhyOpen] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);

  useEffect(() => {
    setWhyOpen(false);
    setDirectionsOpen(false);
  }, [place.id]);

  useEffect(() => {
    if (!whyOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWhyOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [whyOpen]);

  const activeSources = enabledSources.length > 0 ? enabledSources : (['maps'] as SocialSourceKey[]);
  const googleMapsPhotosUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.city}`.trim())}`;
  const displayCuisine = place.cuisine
    ? place.cuisine.replace(/;/g, ' · ').replace(/_/g, ' ')
    : place.category.charAt(0).toUpperCase() + place.category.slice(1);
  const displayHours = place.openingHours || (place.openUntil && place.openUntil !== 'Varies' ? `Open until ${place.openUntil}` : 'Check hours');

  const lookupStrip = (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-tertiary)' }}>
        Look up photos &amp; reviews:
      </span>
      {activeSources.map((src) => (
        <a
          key={src}
          href={buildLookupUrl(place, src)}
          target="_blank"
          rel="noopener noreferrer"
          className="chip"
          style={{
            height: 24,
            padding: '0 8px',
            fontSize: 12,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <span>{SOCIAL_SOURCE_META[src]?.name || SHORT_SOURCE_LABELS[src]}</span>
          <ExternalLink size={11} strokeWidth={2} />
        </a>
      ))}
    </div>
  );

  const whyDrawer = whyOpen && (
    <div className="place-why-drawer">
      {place.address && (
        <div className="why-proof-item" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <MapPin size={13} strokeWidth={2} />
          <span>{place.address}</span>
        </div>
      )}
      {place.openingHours && (
        <div className="why-proof-item">
          <strong>Hours:</strong> {place.openingHours}
        </div>
      )}
      {(place.website || place.phone) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 13 }}>
          {place.website && /^https?:\/\//i.test(place.website) && (
            <a
              href={place.website}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: 'var(--accent)',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Globe size={13} strokeWidth={2} />
              <span>Website</span>
            </a>
          )}
          {place.phone && (
            <a
              href={`tel:${place.phone}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: 'var(--ink-secondary)',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Phone size={13} strokeWidth={2} />
              <span>{place.phone}</span>
            </a>
          )}
        </div>
      )}
      {place.specialties.length > 0 && (
        <div className="specialty-row">
          {place.specialties.map((sp) => (
            <span key={sp} className="specialty-chip">
              {sp}
            </span>
          ))}
        </div>
      )}
      {place.quote && <p className="place-quote">{place.quote}</p>}
    </div>
  );

  const actionRow = (
    <div className="place-actions-bar" style={{ flexWrap: 'wrap' }}>
      <div className="directions-anchor">
        <button
          type="button"
          className="btn-primary"
          style={{ height: 34, padding: '0 12px', fontSize: 13.5 }}
          aria-expanded={directionsOpen}
          onClick={() =>
            setDirectionsOpen((v) => {
              const next = !v;
              if (next) setWhyOpen(false);
              return next;
            })
          }
        >
          <Navigation size={14} strokeWidth={2.1} />
          <span>Directions</span>
        </button>

        {directionsOpen && (
          <DirectionsMenu
            place={place}
            onCopyCoords={(coords) => onToast(`Copied coordinates (${coords}).`)}
            onClose={() => setDirectionsOpen(false)}
          />
        )}
      </div>

      {onAskAboutPlace && (
        <button
          type="button"
          className="btn-soft is-accent"
          style={{ height: 34, padding: '0 11px', fontSize: 13.5 }}
          onClick={() => onAskAboutPlace(place)}
        >
          <MessageSquareHeart size={14} strokeWidth={1.95} style={{ color: 'var(--accent)' }} />
          <span>Ask AI</span>
        </button>
      )}

      <button
        type="button"
        className="btn-soft"
        style={{ height: 34, padding: '0 11px', fontSize: 13.5 }}
        onClick={() => onOpenDateInvite(place.id)}
      >
        <Mail size={14} strokeWidth={1.95} style={{ color: 'var(--accent)' }} />
        <span>Date Invite</span>
      </button>

      <button
        type="button"
        className={`icon-action-btn${place.saved ? ' is-saved' : ''}`}
        onClick={() => onToggleSave(place.id)}
        title={place.saved ? 'Saved Together' : 'Save Together'}
        aria-label={place.saved ? 'Saved Together' : 'Save Together'}
        aria-pressed={Boolean(place.saved)}
      >
        <Heart size={16} strokeWidth={1.95} fill={place.saved ? 'currentColor' : 'none'} />
      </button>

      <button
        type="button"
        className={`icon-action-btn${place.visitedStamp ? ' is-stamped' : ''}`}
        onClick={() => onToggleStamp(place.id)}
        title={place.visitedStamp ? 'Passport Stamped' : 'Mark Been Here'}
        aria-label={place.visitedStamp ? 'Passport Stamped' : 'Mark Been Here'}
        aria-pressed={Boolean(place.visitedStamp)}
      >
        <Award size={16} strokeWidth={1.95} />
      </button>
    </div>
  );

  if (compact) {
    return (
      <div className="ios-place-scroll">
        <div style={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr)', gap: 12, alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 76, height: 76 }}>
            <PlacePhoto place={place} size="compact" />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <h3 className="place-card-title" style={{ fontSize: 19 }}>
              {place.name}
            </h3>
            <div className="place-meta-single tabular" style={{ fontSize: 13 }}>
              {place.hasRealRating && place.rating > 0 ? (
                <>
                  <Star size={13} fill="var(--warm-gold)" color="var(--warm-gold)" />
                  <strong>{place.rating.toFixed(1)}</strong>
                  <span>·</span>
                </>
              ) : (
                <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{displayCuisine}</span>
              )}
              <span>· {place.walkMins} min · {displayHours}</span>
            </div>
            <a
              href={googleMapsPhotosUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--accent)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span>Photos on Google Maps</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>

        {lookupStrip}

        <div className="consensus-summary-row">
          <span className="consensus-sources-inline">{place.neighborhood}</span>
          <button
            type="button"
            className="why-love-btn"
            onClick={() =>
              setWhyOpen((v) => {
                const next = !v;
                if (next) setDirectionsOpen(false);
                return next;
              })
            }
            aria-expanded={whyOpen}
          >
            <span>Venue details</span>
            {whyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {whyDrawer}
        {actionRow}
      </div>
    );
  }

  return (
    <article className="place-card-float" aria-live="polite">
      <div className="place-photo-box" style={{ position: 'relative' }}>
        <PlacePhoto place={place} size="card" />
        <a
          href={googleMapsPhotosUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            position: 'absolute',
            bottom: 7,
            left: 7,
            right: 7,
            padding: '3px 7px',
            borderRadius: 999,
            background: 'rgba(30, 22, 32, 0.78)',
            color: '#FFF7F5',
            fontSize: 11,
            fontWeight: 700,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            zIndex: 3,
          }}
        >
          <span>Photos on Maps</span>
          <ExternalLink size={10} />
        </a>
      </div>

      <div className="place-card-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="place-card-head">
            <h3 className="place-card-title">{place.name}</h3>
            {onClose && (
              <button
                type="button"
                className="icon-close-btn"
                onClick={onClose}
                aria-label="Minimize place card"
              >
                <X size={16} strokeWidth={1.85} />
              </button>
            )}
          </div>

          <div className="place-meta-single tabular">
            {place.hasRealRating && place.rating > 0 ? (
              <>
                <Star size={14} fill="var(--warm-gold)" color="var(--warm-gold)" />
                <strong style={{ color: 'var(--ink-primary)' }}>{place.rating.toFixed(1)}</strong>
              </>
            ) : (
              <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>{displayCuisine}</span>
            )}
            <span>· {place.walkMins} min walk</span>
            <span>· {displayHours}</span>
          </div>

          {lookupStrip}

          <div className="consensus-summary-row">
            <span className="consensus-sources-inline">{place.neighborhood}</span>
            <button
              type="button"
              className="why-love-btn"
              onClick={() =>
                setWhyOpen((v) => {
                  const next = !v;
                  if (next) setDirectionsOpen(false);
                  return next;
                })
              }
              aria-expanded={whyOpen}
            >
              <span>Venue details</span>
              {whyOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>

          {whyDrawer}
        </div>

        {actionRow}
      </div>
    </article>
  );
};
