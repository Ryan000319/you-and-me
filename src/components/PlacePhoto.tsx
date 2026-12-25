import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { buildEsriAerialTileUrl } from '../services/photoVault';
import type { Place } from '../types';

export { buildEsriAerialTileUrl };

export type PlacePhotoTarget = Pick<
  Place,
  'id' | 'name' | 'city' | 'lat' | 'lng'
> & {
  image?: string;
  website?: string;
  wikimediaCommons?: string;
};

interface PlacePhotoProps {
  place: PlacePhotoTarget;
  size: 'thumb' | 'card' | 'compact' | 'spotlight';
  className?: string;
  showAerialBadge?: boolean;
}

interface PhotoResolution {
  photoUrl: string | null;
  source: 'osm' | 'wikimedia' | 'website' | 'aerial';
}

const PHOTO_CACHE = new Map<string, PhotoResolution>();

function isRemoteHttpUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) && !trimmed.includes('arcgisonline.com');
}

export const PlacePhoto: React.FC<PlacePhotoProps> = ({
  place,
  size,
  className = '',
  showAerialBadge = size === 'card',
}) => {
  const initialDirect = isRemoteHttpUrl(place.image) ? place.image!.trim() : null;
  const [resolved, setResolved] = useState<PhotoResolution>(() => {
    if (initialDirect) {
      return { photoUrl: initialDirect, source: 'osm' };
    }
    const cached = PHOTO_CACHE.get(place.id);
    if (cached) return cached;
    return { photoUrl: null, source: 'aerial' };
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (isRemoteHttpUrl(place.image)) {
      setResolved({ photoUrl: place.image!.trim(), source: 'osm' });
      return;
    }

    const cached = PHOTO_CACHE.get(place.id);
    if (cached) {
      setResolved(cached);
      return;
    }

    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({
      name: place.name,
      city: place.city,
    });
    if (place.wikimediaCommons) params.set('wikimedia', place.wikimediaCommons);
    if (place.website) params.set('website', place.website);

    fetch(`/api/place-photo?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const ctype = res.headers.get('Content-Type') || '';
        if (!res.ok || !ctype.includes('application/json')) return null;
        return (await res.json()) as Partial<PhotoResolution>;
      })
      .then((data) => {
        if (cancelled || !data) return;
        const entry: PhotoResolution = {
          photoUrl: typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : null,
          source: data.source || 'aerial',
        };
        PHOTO_CACHE.set(place.id, entry);
        setResolved(entry);
      })
      .catch(() => {
        // Keep aerial tile view gracefully on offline/error
      });

    return () => {
      cancelled = true;
    };
  }, [place.id, place.name, place.city, place.image, place.wikimediaCommons, place.website]);

  const aerialUrl = buildEsriAerialTileUrl(place.lat, place.lng, 16);
  const showRealPhoto = Boolean(resolved.photoUrl && !imgFailed);
  const activeSrc = showRealPhoto ? resolved.photoUrl! : aerialUrl;

  const dims =
    size === 'thumb'
      ? { width: 44, height: 44, borderRadius: 11 }
      : size === 'compact'
        ? { width: 76, height: 76, borderRadius: 14 }
        : { width: '100%', height: '100%', borderRadius: 0 };

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--surface-muted)',
        flexShrink: 0,
        ...dims,
      }}
    >
      <img
        src={activeSrc}
        alt={showRealPhoto ? place.name : `Aerial view of ${place.name}`}
        loading="lazy"
        onError={() => {
          if (showRealPhoto) {
            setImgFailed(true);
          }
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
      {!showRealPhoto && (
        <>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: size === 'thumb' ? 18 : 26,
              height: size === 'thumb' ? 18 : 26,
              borderRadius: '999px',
              background: 'rgba(223, 108, 136, 0.92)',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
              border: '1.5px solid #FFFFFF',
            }}
          >
            <MapPin size={size === 'thumb' ? 10 : 13} strokeWidth={2.3} />
          </span>
          {showAerialBadge && (
            <span
              style={{
                position: 'absolute',
                left: 8,
                top: 8,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'rgba(22, 16, 28, 0.72)',
                color: '#FFFFFF',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.01em',
              }}
            >
              Aerial view
            </span>
          )}
        </>
      )}
    </div>
  );
};
