import React, { useEffect, useRef } from 'react';
import { ExternalLink, Copy, Compass, Navigation, MapPin } from 'lucide-react';
import type { Place } from '../types';
import {
  buildAppleDirectionsUrl,
  buildGoogleDirectionsUrl,
  buildWazeDirectionsUrl,
  formatPlaceCoordinates,
} from '../utils/inviteUrl';

interface DirectionsMenuProps {
  place: Place;
  onCopyCoords: (coordsText: string) => void;
  onClose: () => void;
}

export const DirectionsMenu: React.FC<DirectionsMenuProps> = ({
  place,
  onCopyCoords,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const timer = window.setTimeout(() => {
      document.addEventListener('pointerdown', handleOutside);
      document.addEventListener('click', handleOutside);
    }, 0);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const googleUrl = buildGoogleDirectionsUrl(place);
  const appleUrl = buildAppleDirectionsUrl(place);
  const wazeUrl = buildWazeDirectionsUrl(place);
  const coords = formatPlaceCoordinates(place);

  return (
    <div
      ref={menuRef}
      className="directions-popover"
      role="menu"
      aria-label={`Directions to ${place.name}`}
    >
      <a
        href={googleUrl}
        target="_blank"
        rel="noreferrer"
        role="menuitem"
        className="directions-item"
        onClick={onClose}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <MapPin size={15} strokeWidth={1.9} />
          <span>Open in Google Maps</span>
        </span>
        <ExternalLink size={13} strokeWidth={2} style={{ opacity: 0.65 }} />
      </a>

      <a
        href={appleUrl}
        target="_blank"
        rel="noreferrer"
        role="menuitem"
        className="directions-item"
        onClick={onClose}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Compass size={15} strokeWidth={1.9} />
          <span>Open in Apple Maps</span>
        </span>
        <ExternalLink size={13} strokeWidth={2} style={{ opacity: 0.65 }} />
      </a>

      <a
        href={wazeUrl}
        target="_blank"
        rel="noreferrer"
        role="menuitem"
        className="directions-item"
        onClick={onClose}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Navigation size={15} strokeWidth={1.9} />
          <span>Open in Waze</span>
        </span>
        <ExternalLink size={13} strokeWidth={2} style={{ opacity: 0.65 }} />
      </a>

      <button
        type="button"
        role="menuitem"
        className="directions-item"
        onClick={() => {
          if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(coords).catch(() => {});
          }
          onCopyCoords(coords);
          onClose();
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Copy size={15} strokeWidth={1.9} />
          <span>Copy Coordinates</span>
        </span>
        <span className="tabular" style={{ fontSize: 12.5, opacity: 0.65 }}>
          {place.lat.toFixed(2)}, {place.lng.toFixed(2)}
        </span>
      </button>
    </div>
  );
};
