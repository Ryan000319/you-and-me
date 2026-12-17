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
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import type { Place, SocialSourceKey } from '../types';
import { DirectionsMenu } from './DirectionsMenu';

interface PlaceCardProps {
  place: Place;
  enabledSources: SocialSourceKey[];
  compact?: boolean;
  onClose?: () => void;
  onToggleSave: (placeId: string) => void;
  onToggleStamp: (placeId: string) => void;
  onOpenDateInvite: (placeId: string) => void;
  onToast: (msg: string) => void;
}

const SHORT_SOURCE_LABELS: Record<SocialSourceKey, string> = {
  maps: 'Maps',
  xhs: 'XHS',
  tiktok: 'TikTok',
  instagram: 'IG',
  facebook: 'FB',
};

export const PlaceCard: React.FC<PlaceCardProps> = ({
  place,
  enabledSources,
  compact = false,
  onClose,
  onToggleSave,
  onToggleStamp,
  onOpenDateInvite,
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

  const activeCount = enabledSources.length;
  const consensusText =
    activeCount === 0
      ? 'Social feeds paused'
      : enabledSources.map((s) => SHORT_SOURCE_LABELS[s]).join(' · ');

  const whyLabel = `Why ${Math.max(activeCount, 1)} ${activeCount === 1 ? 'app loves' : 'apps love'} it`;

  const whyDrawer = whyOpen && (
    <div className="place-why-drawer">
      {enabledSources.map((src) => {
        const proof = place.socialProofs[src];
        if (!proof) return null;
        return (
          <div key={src} className="why-proof-item">
            <strong>{SOCIAL_SOURCE_META[src].shortName}:</strong> {proof.label} — {proof.snippet}
          </div>
        );
      })}
      {place.specialties.length > 0 && (
        <div className="specialty-row">
          {place.specialties.map((sp) => (
            <span key={sp} className="specialty-chip">
              {sp}
            </span>
          ))}
        </div>
      )}
      <p className="place-quote">"{place.quote}"</p>
    </div>
  );

  const actionRow = (
    <div className="place-actions-bar">
      <div className="directions-anchor">
        <button
          type="button"
          className="btn-primary"
          style={{ height: 36, padding: '0 14px' }}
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

      <button
        type="button"
        className="btn-soft is-accent"
        style={{ height: 36, padding: '0 13px' }}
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
            <img
              src={place.image}
              alt={place.name}
              width={76}
              height={76}
              style={{
                width: 76,
                height: 76,
                borderRadius: 14,
                objectFit: 'cover',
                border: '1px solid var(--border-hairline)',
                display: 'block',
              }}
            />
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <h3 className="place-card-title" style={{ fontSize: 19 }}>
              {place.name}
            </h3>
            <div className="place-meta-single tabular" style={{ fontSize: 13.5 }}>
              <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{place.matchScore}%</span>
              <span>·</span>
              <Star size={13} fill="var(--warm-gold)" color="var(--warm-gold)" />
              <strong>{place.rating.toFixed(1)}</strong>
              <span>· {place.walkMins} min · Until {place.openUntil}</span>
            </div>
          </div>
        </div>

        <div className="consensus-summary-row">
          <span className="consensus-sources-inline">{consensusText}</span>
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
            <span>{whyLabel}</span>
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
      <div className="place-photo-box">
        <img
          src={place.image}
          alt={place.name}
          width={138}
          height={138}
          className="place-photo-img"
        />
        <span className="place-match-badge tabular">{place.matchScore}% Match</span>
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
            <Star size={14} fill="var(--warm-gold)" color="var(--warm-gold)" />
            <strong style={{ color: 'var(--ink-primary)' }}>{place.rating.toFixed(1)}</strong>
            <span>· {place.walkMins} min walk</span>
            <span>· Open until {place.openUntil}</span>
            <span>· {place.priceLevel}</span>
          </div>

          <div className="consensus-summary-row">
            <span className="consensus-sources-inline">{consensusText}</span>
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
              <span>{whyLabel}</span>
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
