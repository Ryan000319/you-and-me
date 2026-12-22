import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Camera,
  RotateCw,
  Download,
  Check,
  Sparkles,
  Trophy,
  Clock,
  Trash2,
} from 'lucide-react';
import { BINGO_BOARD_SQUARES } from '../data/gameDecks';
import {
  buildEsriAerialTileUrl,
  compressImageToWebpDataUrl,
  exportPolaroidCardPng,
} from '../services/photoVault';
import type {
  BingoSquareId,
  GameDeckKey,
  PolaroidMemory,
  ThemeKey,
} from '../types';

export interface PolaroidDraftSeed {
  id?: string;
  venueName: string;
  neighborhood: string;
  city: string;
  lat: number;
  lng: number;
  deck?: GameDeckKey;
  plotTwist?: string;
  walkMinsYou?: number;
  walkMinsPartner?: number;
  suggestedBingoTags?: BingoSquareId[];
  existingMemory?: PolaroidMemory;
}

interface PolaroidPassportModalProps {
  seed: PolaroidDraftSeed;
  existingMemories: PolaroidMemory[];
  partnerName: string;
  theme: ThemeKey;
  onSaveMemory: (memory: PolaroidMemory) => Promise<void>;
  onDeleteMemory?: (memoryId: string) => Promise<void>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIso(days: number): string {
  const d = new Date(Date.now() + days * 86400 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const PolaroidPassportModal: React.FC<PolaroidPassportModalProps> = ({
  seed,
  existingMemories,
  partnerName,
  theme,
  onSaveMemory,
  onDeleteMemory,
  onToast,
  onClose,
}) => {
  const existing = seed.existingMemory;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [venueName, setVenueName] = useState(existing?.venueName || seed.venueName);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(existing?.photoDataUrl);
  const [developing, setDeveloping] = useState(false);
  const [flipped, setFlipped] = useState(false);

  const [youNote, setYouNote] = useState(
    existing?.youNote || 'Best corner table and warm conversation.'
  );
  const [partnerNote, setPartnerNote] = useState(
    existing?.partnerNote || 'Already plotting next week’s wax seal.'
  );
  const [bingoTags, setBingoTags] = useState<BingoSquareId[]>(
    existing?.bingoTags || seed.suggestedBingoTags || ['halfway-match']
  );
  const [capsuleSealed, setCapsuleSealed] = useState<boolean>(
    Boolean(existing?.capsuleUnlockDateISO)
  );
  const [duelChoice, setDuelChoice] = useState<'tonight' | 'rival' | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const aerialUrl = useMemo(
    () =>
      existing?.aerialFallbackUrl ||
      buildEsriAerialTileUrl(seed.lat, seed.lng, 16),
    [existing?.aerialFallbackUrl, seed.lat, seed.lng]
  );

  // Pick a rival memory for the 1-tap Beli-style Couple Canon Duel
  const rivalMemory = useMemo(() => {
    const others = existingMemories.filter((m) => m.id !== existing?.id);
    if (others.length === 0) return null;
    return others[0];
  }, [existingMemories, existing?.id]);

  const computedRankScore = useMemo(() => {
    if (existing && !duelChoice) return existing.rankScore;
    if (!rivalMemory) return 94;
    if (duelChoice === 'tonight') return Math.min(100, rivalMemory.rankScore + 2);
    if (duelChoice === 'rival') return Math.max(72, rivalMemory.rankScore - 2);
    return 92;
  }, [existing, rivalMemory, duelChoice]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const webp = await compressImageToWebpDataUrl(file, 640, 0.72);
      setPhotoDataUrl(webp);
      setFlipped(false);
      setDeveloping(true);
      window.setTimeout(() => setDeveloping(false), 2250);
      onToast('Photo compressed locally (<50KB WebP) — developing Polaroid.');
    } catch {
      onToast('Could not read image file. Using aerial postcard fallback.');
    }
  };

  const toggleBingoTag = (id: BingoSquareId) => {
    setBingoTags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const buildMemoryObject = (): PolaroidMemory => ({
    id: existing?.id || seed.id || `mem-${Date.now()}`,
    venueName: venueName.trim() || seed.venueName || 'Our Date Night',
    neighborhood: existing?.neighborhood || seed.neighborhood,
    city: existing?.city || seed.city,
    lat: existing?.lat ?? seed.lat,
    lng: existing?.lng ?? seed.lng,
    dateISO: existing?.dateISO || todayIso(),
    deck: existing?.deck || seed.deck,
    plotTwist: existing?.plotTwist || seed.plotTwist,
    photoDataUrl,
    aerialFallbackUrl: aerialUrl,
    youNote: youNote.trim() || 'A favorite table together.',
    partnerNote: partnerNote.trim() || 'Worth repeating soon.',
    youName: 'You',
    partnerName: partnerName || 'Maya',
    walkMinsYou: existing?.walkMinsYou ?? seed.walkMinsYou ?? 9,
    walkMinsPartner: existing?.walkMinsPartner ?? seed.walkMinsPartner ?? 10,
    rankScore: computedRankScore,
    bingoTags,
    capsuleUnlockDateISO: capsuleSealed
      ? existing?.capsuleUnlockDateISO || addDaysIso(90)
      : undefined,
    createdAt: existing?.createdAt || Date.now(),
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const mem = buildMemoryObject();
      await onSaveMemory(mem);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const mem = buildMemoryObject();
      const blob = await exportPolaroidCardPng(mem, theme);
      if (!blob) {
        onToast('PNG export is unavailable in this browser.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `you-and-me-polaroid-${mem.dateISO}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('Privacy-safe Story Polaroid PNG downloaded (coordinates stripped).');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!existing || !onDeleteMemory) return;
    await onDeleteMemory(existing.id);
    onClose();
  };

  const displayPhoto = photoDataUrl || aerialUrl;

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="polaroidModalHeading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box is-wide">
        <div className="modal-head">
          <div>
            <h2 id="polaroidModalHeading" className="modal-title">
              {existing ? 'Keepsake Polaroid Stamp' : 'Stamp Tonight’s Polaroid'}
            </h2>
            <p className="modal-sub">
              Snap 1 candid photo (or use the $0 aerial postcard), sign both sides in dual ink, and stamp your 3x3 Couple Bingo.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Polaroid Passport"
          >
            <X size={16} strokeWidth={1.85} />
          </button>
        </div>

        <div className="modal-body">
          <div className="polaroid-modal-layout">
            {/* Left: Interactive 3D Flippable Polaroid Preview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="polaroid-flip-scene">
                <div className={`polaroid-flip-card${flipped ? ' is-flipped' : ''}`}>
                  {/* FRONT FACE */}
                  <div className="polaroid-face">
                    <div className="polaroid-photo-mat">
                      <img
                        src={displayPhoto}
                        alt={venueName}
                        width={420}
                        height={315}
                        className={developing ? 'is-developing' : ''}
                      />
                      {!photoDataUrl && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            padding: '3px 9px',
                            borderRadius: 999,
                            background: 'rgba(37, 29, 54, 0.76)',
                            color: '#FFF7F5',
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          Aerial Postcard Stamp
                        </span>
                      )}
                    </div>

                    <div className="polaroid-caption-row">
                      <div style={{ minWidth: 0 }}>
                        <div className="polaroid-hand-title">{venueName}</div>
                        <div style={{ fontSize: 13, opacity: 0.72 }} className="tabular">
                          {seed.neighborhood}
                          {seed.city ? `, ${seed.city}` : ''} · {existing?.dateISO || todayIso()}
                        </div>
                      </div>
                      <div className="wax-seal-badge is-accepted" style={{ width: 46, height: 46 }}>
                        <img
                          src="/images/date-seal.png"
                          alt="Stamped wax seal"
                          width={46}
                          height={46}
                          className="wax-seal-img"
                        />
                      </div>
                    </div>

                    {seed.plotTwist && (
                      <div className="mystery-twist-tag">
                        <Sparkles size={12} strokeWidth={2} />
                        <span>Twist: {seed.plotTwist}</span>
                      </div>
                    )}
                  </div>

                  {/* BACK FACE ("Two Perspectives, One Night") */}
                  <div className="polaroid-face polaroid-face-back">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="mystery-clue-kicker">Two Perspectives, One Night</span>
                        <span className="tabular" style={{ fontSize: 12.5, opacity: 0.7 }}>
                          Canon #{computedRankScore}
                        </span>
                      </div>

                      <div className="polaroid-ink-card">
                        <div className="polaroid-ink-label" style={{ color: 'var(--accent)' }}>
                          You wrote
                        </div>
                        <div
                          className="polaroid-ink-text"
                          style={capsuleSealed ? { filter: 'blur(4px)' } : undefined}
                        >
                          "{youNote}"
                        </div>
                      </div>

                      <div className="polaroid-ink-card is-partner">
                        <div className="polaroid-ink-label" style={{ color: 'var(--secondary)' }}>
                          {partnerName || 'Maya'} wrote
                        </div>
                        <div
                          className="polaroid-ink-text"
                          style={capsuleSealed ? { filter: 'blur(4px)' } : undefined}
                        >
                          "{partnerNote}"
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: 12.5,
                        opacity: 0.72,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{capsuleSealed ? '90-Day Time Capsule Sealed' : 'Signed in dual ink'}</span>
                      <span className="tabular">
                        You {seed.walkMinsYou ?? 9}m · {partnerName || 'Maya'} {seed.walkMinsPartner ?? 10}m
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleFileChange(e)}
                />
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: 36, fontSize: 13.5 }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera size={15} strokeWidth={2} />
                  <span>{photoDataUrl ? 'Replace Photo' : 'Add Candid Photo'}</span>
                </button>
                <button
                  type="button"
                  className="btn-soft"
                  style={{ height: 36, fontSize: 13.5 }}
                  onClick={() => setFlipped((f) => !f)}
                >
                  <RotateCw size={14} strokeWidth={2} />
                  <span>{flipped ? 'View Front' : 'Flip & Sign Back'}</span>
                </button>
                <button
                  type="button"
                  className="btn-soft"
                  style={{ height: 36, fontSize: 13.5 }}
                  disabled={exporting}
                  onClick={() => void handleDownloadPng()}
                >
                  <Download size={14} strokeWidth={2} />
                  <span>{exporting ? 'Rendering...' : 'Story PNG'}</span>
                </button>
              </div>
            </div>

            {/* Right: Dual-Ink Signing, Couple Canon Duel & Bingo Stamps */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label" htmlFor="polVenue">
                  Spot / Night Title
                </label>
                <input
                  id="polVenue"
                  className="cute-input"
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="polYouNote">
                  Your 1-Line Highlight (Rose Ink)
                </label>
                <input
                  id="polYouNote"
                  className="cute-input"
                  type="text"
                  value={youNote}
                  onChange={(e) => setYouNote(e.target.value)}
                  onFocus={() => setFlipped(true)}
                  placeholder="Best bite, table detail, or laugh..."
                />
              </div>

              <div>
                <label className="field-label" htmlFor="polPartnerNote">
                  {partnerName || 'Maya'}’s Inside-Joke Quote (Pistachio Ink)
                </label>
                <input
                  id="polPartnerNote"
                  className="cute-input"
                  type="text"
                  value={partnerNote}
                  onChange={(e) => setPartnerNote(e.target.value)}
                  onFocus={() => setFlipped(true)}
                  placeholder="Out-of-context quote from tonight..."
                />
              </div>

              {/* 1-Tap Beli-Style Couple Canon Duel */}
              {rivalMemory && (
                <div className="canon-duel-box">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontFamily: 'var(--font-display)',
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: 'var(--accent)',
                    }}
                  >
                    <Trophy size={14} strokeWidth={2.1} />
                    <span>Couple Canon Duel — Which night felt more iconic?</span>
                  </div>
                  <div className="canon-duel-grid">
                    <button
                      type="button"
                      className={`canon-duel-btn${duelChoice === 'tonight' ? ' is-picked' : ''}`}
                      onClick={() => setDuelChoice('tonight')}
                    >
                      <strong style={{ fontSize: 13.5 }}>{venueName || 'Tonight'}</strong>
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        Takes the higher rank
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`canon-duel-btn${duelChoice === 'rival' ? ' is-picked' : ''}`}
                      onClick={() => setDuelChoice('rival')}
                    >
                      <strong style={{ fontSize: 13.5 }}>{rivalMemory.venueName}</strong>
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        Keeps its crown ({rivalMemory.dateISO})
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bingo Square Auto-Stamp Picker */}
              <div>
                <span className="field-label">Stamp Matching 3x3 Bingo Squares</span>
                <div className="twist-chips-grid">
                  {BINGO_BOARD_SQUARES.map((sq) => {
                    const active = bingoTags.includes(sq.id);
                    return (
                      <button
                        key={sq.id}
                        type="button"
                        className={`twist-stamp-btn${active ? ' is-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => toggleBingoTag(sq.id)}
                      >
                        {sq.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional 90-Day Time Capsule Seal */}
              <div
                className="settings-card"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Clock size={15} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>90-Day Time Capsule</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      Frost the back quotes until a future anniversary check-in
                    </div>
                  </div>
                </div>
                <label className="toggle-switch" aria-label="Enable 90-day time capsule">
                  <input
                    type="checkbox"
                    checked={capsuleSealed}
                    onChange={(e) => setCapsuleSealed(e.target.checked)}
                  />
                  <span className="toggle-track" />
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {existing && onDeleteMemory ? (
              <button
                type="button"
                className="btn-soft"
                style={{ height: 36, fontSize: 13.5 }}
                onClick={() => void handleDelete()}
              >
                <Trash2 size={14} strokeWidth={2} />
                <span>Remove Stamp</span>
              </button>
            ) : (
              <span style={{ fontSize: 13, color: 'var(--ink-tertiary)' }}>
                Stored privately in device IndexedDB ($0 photo cost).
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            <Check size={16} strokeWidth={2.2} />
            <span>{saving ? 'Stamping...' : existing ? 'Update Polaroid' : 'Press Wax Seal & Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
