import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  ChevronDown,
  ChevronUp,
  LocateFixed,
  Search,
  Monitor,
  Smartphone,
  Loader2,
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import type { GeocodedLocation } from '../services/geocoding';
import { geocodeLocation, searchLocations } from '../services/geocoding';
import type {
  DiscoveryTrace,
  FontPairingKey,
  SocialSourceKey,
  ThemeKey,
} from '../types';

interface DynamicIslandProps {
  areaLabel: string;
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  viewMode: 'desktop' | 'mobile';
  liveTrace: DiscoveryTrace | null;
  isLocating: boolean;
  locationSource?: 'gps' | 'edge-ip' | 'manual' | 'fallback';
  locationNotice?: string | null;
  pinDropMode?: boolean;
  partnerJoined: boolean;
  partnerName: string;
  gameStatusText?: string;
  isIos?: boolean;
  hideViewToggle?: boolean;
  onSelectLocation: (loc: { label: string; city: string; lat: number; lng: number }) => void;
  onAutoDetectLocation: () => void;
  onTogglePinDrop?: () => void;
  onThemeChange: (theme: ThemeKey) => void;
  onFontChange: (font: FontPairingKey) => void;
  onViewModeChange: (mode: 'desktop' | 'mobile') => void;
}

const AREA_PRESETS = [
  { label: 'Nakameguro', city: 'Tokyo', lat: 35.6443, lng: 139.6991 },
  { label: 'Shibuya', city: 'Tokyo', lat: 35.658, lng: 139.7016 },
  { label: 'Singapore', city: 'Singapore', lat: 1.2838, lng: 103.8515 },
  { label: 'Kuala Lumpur', city: 'Kuala Lumpur', lat: 3.148, lng: 101.7133 },
];

const THEMES: { key: ThemeKey; short: string; dot: string }[] = [
  { key: 'patisserie', short: 'Blush', dot: 'dot-patisserie' },
  { key: 'peach', short: 'Peach', dot: 'dot-peach' },
  { key: 'lavender', short: 'Lavender', dot: 'dot-lavender' },
];

const FONTS: { key: FontPairingKey; label: string }[] = [
  { key: 'quicksand', label: 'Quicksand' },
  { key: 'fredoka', label: 'Fredoka' },
  { key: 'mplus', label: 'M PLUS' },
];

export const DynamicIsland: React.FC<DynamicIslandProps> = ({
  areaLabel,
  theme,
  fontPairing,
  viewMode,
  liveTrace,
  isLocating,
  locationSource = 'edge-ip',
  locationNotice = null,
  pinDropMode = false,
  partnerJoined,
  partnerName,
  gameStatusText,
  isIos = false,
  hideViewToggle = false,
  onSelectLocation,
  onAutoDetectLocation,
  onTogglePinDrop,
  onThemeChange,
  onFontChange,
  onViewModeChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodedLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const lastSearchedQueryRef = useRef<string>('');
  const searchSeqRef = useRef<number>(0);

  // Close on outside click or Escape
  useEffect(() => {
    if (!expanded) return;
    const onOutside = (e: Event) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    const timer = window.setTimeout(() => {
      document.addEventListener('pointerdown', onOutside);
      document.addEventListener('click', onOutside);
    }, 0);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('click', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  // Debounced live location search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !expanded) {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setResults([]);
      setSearching(false);
      setHasSearched(false);
      lastSearchedQueryRef.current = '';
      return;
    }

    let cancelled = false;
    const seq = ++searchSeqRef.current;
    setHasSearched(false);

    debounceTimerRef.current = window.setTimeout(() => {
      setSearching(true);
      searchLocations(trimmed, 4)
        .then((items) => {
          if (!cancelled && seq === searchSeqRef.current) {
            setResults(items);
            lastSearchedQueryRef.current = trimmed.toLowerCase();
            setHasSearched(true);
          }
        })
        .catch(() => {
          if (!cancelled && seq === searchSeqRef.current) {
            setResults([]);
            lastSearchedQueryRef.current = trimmed.toLowerCase();
            setHasSearched(true);
          }
        })
        .finally(() => {
          if (!cancelled && seq === searchSeqRef.current) {
            setSearching(false);
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [query, expanded]);

  // Compute live activity text & progress while AI Discovery Flow is scanning
  const liveActivity = useMemo(() => {
    if (!liveTrace) return null;
    const appSteps = liveTrace.steps.filter(
      (s) => s.source !== 'parser' && s.source !== 'consensus'
    );
    const total = Math.max(appSteps.length, 1);
    const doneCount = appSteps.filter((s) => s.status === 'done').length;
    const scanningStep = appSteps.find((s) => s.status === 'scanning');

    let stepName = 'Cross-referencing';
    if (scanningStep && scanningStep.source !== 'parser' && scanningStep.source !== 'consensus') {
      stepName = `Checking ${SOCIAL_SOURCE_META[scanningStep.source as SocialSourceKey]?.name || scanningStep.headline}`;
    } else if (doneCount === total) {
      stepName = 'Ranking consensus';
    }
    const currentIdx = Math.min(doneCount + 1, total);
    const pct = Math.min(100, Math.round(((doneCount + 0.5) / total) * 100));
    return {
      text: `${stepName} · ${currentIdx}/${total}`,
      pct,
    };
  }, [liveTrace]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (
      results.length > 0 &&
      lastSearchedQueryRef.current === trimmed.toLowerCase()
    ) {
      const top = results[0];
      onSelectLocation({ label: top.label, city: top.city, lat: top.lat, lng: top.lng });
      setQuery('');
      setResults([]);
      setHasSearched(false);
      setExpanded(false);
      return;
    }

    const seq = ++searchSeqRef.current;
    setSearching(true);
    setHasSearched(false);
    try {
      const items = await searchLocations(trimmed, 4);
      if (seq !== searchSeqRef.current) return;
      if (items.length > 0) {
        const top = items[0];
        onSelectLocation({ label: top.label, city: top.city, lat: top.lat, lng: top.lng });
        setQuery('');
        setResults([]);
        setHasSearched(false);
        setExpanded(false);
        return;
      }
      const hit = await geocodeLocation(trimmed);
      if (seq !== searchSeqRef.current) return;
      if (hit) {
        onSelectLocation({ label: hit.label, city: hit.city, lat: hit.lat, lng: hit.lng });
        setQuery('');
        setResults([]);
        setHasSearched(false);
        setExpanded(false);
      } else {
        setResults([]);
        lastSearchedQueryRef.current = trimmed.toLowerCase();
        setHasSearched(true);
      }
    } finally {
      if (seq === searchSeqRef.current) {
        setSearching(false);
      }
    }
  };

  const shortArea = areaLabel.split(',')[0].trim() || 'Nakameguro';

  return (
    <div
      ref={anchorRef}
      className={`dynamic-island-anchor${isIos ? ' is-ios' : ''}`}
    >
      {/* Resting / Live-Activity Compact Pill */}
      <button
        type="button"
        className={`island-pill${liveActivity ? ' is-live' : ''}`}
        aria-expanded={expanded}
        aria-label={`Location and appearance controls, currently near ${shortArea}`}
        onClick={() => setExpanded((v) => !v)}
      >
        {liveActivity ? (
          <>
            <span className="discovery-pulse" aria-hidden="true" />
            <span className="tabular">{liveActivity.text}</span>
            <span className="island-progress-track" aria-hidden="true">
              <span
                className="island-progress-fill"
                style={{ width: `${liveActivity.pct}%` }}
              />
            </span>
          </>
        ) : (
          <>
            {isLocating ? (
              <Loader2 size={15} strokeWidth={2} className="spin-icon" style={{ color: 'var(--accent)', flexShrink: 0 }} />
            ) : (
              <MapPin size={15} strokeWidth={2} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            )}
            <span>
              {isLocating ? 'Detecting GPS...' : `Near ${shortArea}`}
            </span>
            {partnerJoined ? (
              <span className="monogram-stack" aria-hidden="true" style={{ marginLeft: 2 }}>
                <span className="monogram-ring" style={{ width: 20, height: 20, fontSize: 11.5 }}>
                  Y
                </span>
                <span
                  className="monogram-ring is-guest"
                  style={{ width: 20, height: 20, fontSize: 11.5 }}
                >
                  {partnerName.charAt(0).toUpperCase()}
                </span>
              </span>
            ) : (
              <span className="live-dot" aria-hidden="true" />
            )}
            {expanded ? (
              <ChevronUp size={15} strokeWidth={2} style={{ opacity: 0.7 }} />
            ) : (
              <ChevronDown size={15} strokeWidth={2} style={{ opacity: 0.7 }} />
            )}
          </>
        )}
      </button>

      {/* Expanded Morphing Control Panel */}
      {expanded && (
        <div className="island-panel" role="dialog" aria-label="Where are we going out?">
          <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: -2 }}>
            Where are we going out?
          </div>
          {/* Location Search + Auto-Detect */}
          <form className="island-search-row" onSubmit={handleSearchSubmit}>
            <div className="island-search-box">
              <Search size={15} strokeWidth={1.9} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
              <input
                type="text"
                className="island-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city or neighborhood..."
                aria-label="Search city or neighborhood"
              />
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ height: 38, padding: '0 13px', whiteSpace: 'nowrap' }}
              disabled={isLocating}
              onClick={() => {
                onAutoDetectLocation();
                setExpanded(false);
              }}
            >
              {isLocating ? (
                <Loader2 size={15} strokeWidth={2} className="spin-icon" />
              ) : (
                <LocateFixed size={15} strokeWidth={2} />
              )}
              <span>{isLocating ? 'Detecting GPS...' : 'Locate Me'}</span>
            </button>

            {onTogglePinDrop && (
              <button
                type="button"
                className={pinDropMode ? 'btn-primary' : 'btn-soft'}
                style={{ height: 38, padding: '0 11px', whiteSpace: 'nowrap' }}
                onClick={() => {
                  onTogglePinDrop();
                  setExpanded(false);
                }}
              >
                <MapPin size={14} strokeWidth={2} />
                <span>Drop Pin</span>
              </button>
            )}
          </form>

          {locationNotice && (
            <div
              style={{
                padding: '7px 10px',
                borderRadius: 10,
                background:
                  locationSource === 'gps' || locationSource === 'manual'
                    ? 'var(--secondary-wash)'
                    : 'var(--accent-wash)',
                color:
                  locationSource === 'gps' || locationSource === 'manual'
                    ? 'var(--secondary)'
                    : 'var(--ink-secondary)',
                fontSize: 12.5,
                fontWeight: 600,
                lineHeight: 1.35,
              }}
            >
              {locationNotice}
            </div>
          )}

          {/* Search Autocomplete Results */}
          {(searching || results.length > 0 || (query.trim().length > 0 && hasSearched)) && (
            <div className="island-results-list" role="region" aria-live="polite">
              {searching && (
                <div className="island-result-status">
                  <Loader2 size={14} strokeWidth={2} className="spin-icon" />
                  <span>Searching...</span>
                </div>
              )}
              {!searching && results.length === 0 && hasSearched && (
                <div className="island-result-status">
                  <span>No matching area found</span>
                </div>
              )}
              {!searching &&
                results.map((loc) => (
                  <button
                    key={`${loc.label}-${loc.lat}-${loc.lng}`}
                    type="button"
                    className="island-result-btn"
                    onClick={() => {
                      onSelectLocation({
                        label: loc.label,
                        city: loc.city,
                        lat: loc.lat,
                        lng: loc.lng,
                      });
                      setQuery('');
                      setResults([]);
                      setHasSearched(false);
                      setExpanded(false);
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>{loc.label}</span>
                    <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                      {loc.country}
                    </span>
                  </button>
                ))}
            </div>
          )}

          {/* Quick Area Presets */}
          <div className="island-presets" role="group" aria-label="Quick areas">
            {AREA_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`island-preset-chip${shortArea.toLowerCase() === preset.label.toLowerCase() ? ' is-active' : ''}`}
                onClick={() => {
                  onSelectLocation(preset);
                  setExpanded(false);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="island-divider" />

          {/* Tucked-Away Appearance & Viewport Controls */}
          <div className="island-controls-grid">
            <div className="island-control-row">
              <span className="island-control-label">Theme</span>
              <div className="theme-swatches" role="group" aria-label="Theme">
                {THEMES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`swatch-pill${theme === t.key ? ' is-active' : ''}`}
                    onClick={() => onThemeChange(t.key)}
                  >
                    <span className={`theme-dot ${t.dot}`} aria-hidden="true" />
                    <span>{t.short}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="island-control-row">
              <span className="island-control-label">Font</span>
              <div className="segmented" role="group" aria-label="Font Pairing">
                {FONTS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`seg-btn${fontPairing === f.key ? ' is-active' : ''}`}
                    style={{ height: 28, padding: '0 10px', fontSize: 13.5 }}
                    onClick={() => onFontChange(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {!hideViewToggle && (
              <div className="island-control-row">
                <span className="island-control-label">View</span>
                <div className="segmented" role="group" aria-label="Viewport Mode">
                  <button
                    type="button"
                    className={`seg-btn${viewMode === 'desktop' ? ' is-active' : ''}`}
                    style={{ height: 28, padding: '0 11px', fontSize: 13.5 }}
                    onClick={() => {
                      onViewModeChange('desktop');
                      setExpanded(false);
                    }}
                  >
                    <Monitor size={14} strokeWidth={1.85} />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${viewMode === 'mobile' ? ' is-active' : ''}`}
                    style={{ height: 28, padding: '0 11px', fontSize: 13.5 }}
                    onClick={() => {
                      onViewModeChange('mobile');
                      setExpanded(false);
                    }}
                  >
                    <Smartphone size={14} strokeWidth={1.85} />
                    <span>iOS Preview</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
