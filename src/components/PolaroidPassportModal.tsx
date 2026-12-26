import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Camera, Download, Check, Trash2 } from 'lucide-react';
import {
  buildEsriAerialTileUrl,
  compressImageToWebpDataUrl,
  exportPolaroidCardPng,
} from '../services/photoVault';
import type { PolaroidMemory, ThemeKey } from '../types';

export interface PolaroidDraftSeed {
  id?: string;
  venueName: string;
  neighborhood: string;
  city: string;
  lat: number;
  lng: number;
  walkMinsYou?: number;
  walkMinsPartner?: number;
  existingMemory?: PolaroidMemory;
}

interface PolaroidPassportModalProps {
  seed: PolaroidDraftSeed;
  theme: ThemeKey;
  onSaveMemory: (memory: PolaroidMemory) => Promise<void>;
  onDeleteMemory?: (memoryId: string) => Promise<void>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const PolaroidPassportModal: React.FC<PolaroidPassportModalProps> = ({
  seed,
  theme,
  onSaveMemory,
  onDeleteMemory,
  onToast,
  onClose,
}) => {
  const existing = seed.existingMemory;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [venueName, setVenueName] = useState(existing?.venueName || seed.venueName);
  const [note, setNote] = useState(existing?.youNote || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(existing?.photoDataUrl);
  const [developing, setDeveloping] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Open native <dialog> modally (Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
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

  const aerialUrl = useMemo(
    () =>
      existing?.aerialFallbackUrl ||
      buildEsriAerialTileUrl(seed.lat, seed.lng, 16),
    [existing?.aerialFallbackUrl, seed.lat, seed.lng]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const webp = await compressImageToWebpDataUrl(file, 640, 0.72);
      setPhotoDataUrl(webp);
      setDeveloping(true);
      window.setTimeout(() => setDeveloping(false), 2000);
    } catch {
      onToast('Could not read that photo. Keeping the map postcard instead.');
    }
  };

  const buildMemory = (): PolaroidMemory => ({
    id: existing?.id || seed.id || `mem-${Date.now()}`,
    venueName: venueName.trim() || seed.venueName || 'Date Night',
    neighborhood: existing?.neighborhood || seed.neighborhood,
    city: existing?.city || seed.city,
    lat: existing?.lat ?? seed.lat,
    lng: existing?.lng ?? seed.lng,
    dateISO: existing?.dateISO || todayIso(),
    photoDataUrl,
    aerialFallbackUrl: aerialUrl,
    youNote: note.trim() || 'A lovely time together.',
    partnerNote: existing?.partnerNote || '',
    youName: 'You',
    partnerName: 'Partner',
    walkMinsYou: existing?.walkMinsYou ?? seed.walkMinsYou ?? 9,
    walkMinsPartner: existing?.walkMinsPartner ?? seed.walkMinsPartner ?? 10,
    rankScore: existing?.rankScore ?? 95,
    bingoTags: existing?.bingoTags ?? [],
    createdAt: existing?.createdAt || Date.now(),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveMemory(buildMemory());
      dialogRef.current?.close();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const mem = buildMemory();
      const blob = await exportPolaroidCardPng(mem, theme);
      if (!blob) {
        onToast('Image download is unavailable in this browser.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `you-and-me-memory-${mem.dateISO}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('Polaroid image downloaded.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!existing || !onDeleteMemory) return;
    await onDeleteMemory(existing.id);
    dialogRef.current?.close();
  };

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const el = dialogRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={dialogRef}
      className="native-modal-dialog is-md"
      aria-labelledby="polaroidModalHeading"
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
      <form className="native-modal-inner" onSubmit={(e) => void handleSubmit(e)}>
        <div className="modal-head">
          <div>
            <h1 id="polaroidModalHeading" className="modal-title">
              {existing ? 'Saved Polaroid Memory' : 'Save Polaroid Memory'}
            </h1>
            <p className="modal-sub">
              Add a photo and a quick note to pin this memory on your map.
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
          <div className="simple-polaroid-layout">
            {/* Polaroid Preview */}
            <div className="polaroid-face">
              <div className="polaroid-photo-mat">
                <img
                  src={photoDataUrl || aerialUrl}
                  alt={venueName}
                  width={400}
                  height={300}
                  className={developing ? 'is-developing' : ''}
                />
              </div>
              <div className="polaroid-caption-row">
                <div style={{ minWidth: 0 }}>
                  <div className="polaroid-hand-title">{venueName || 'Our Date'}</div>
                  <div style={{ fontSize: 13.5, opacity: 0.72 }} className="tabular">
                    {seed.neighborhood} · {existing?.dateISO || todayIso()}
                  </div>
                </div>
                <div className="wax-seal-badge is-accepted" style={{ width: 42, height: 42 }}>
                  <img
                    src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                    alt=""
                    width={42}
                    height={42}
                    className="wax-seal-img"
                  />
                </div>
              </div>
              {note.trim() && (
                <p className="polaroid-ink-text" style={{ marginTop: 2 }}>
                  "{note.trim()}"
                </p>
              )}
            </div>

            {/* Clean 2-Field Form */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleFileChange(e)}
                />
                <button
                  type="button"
                  className="btn-soft"
                  style={{ width: '100%', minHeight: 46 }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{photoDataUrl ? 'Change Photo' : 'Add Photo (Optional)'}</span>
                </button>
              </div>

              <div>
                <label className="field-label" htmlFor="polVenue">
                  Spot Name
                </label>
                <input
                  id="polVenue"
                  className="cute-input"
                  style={{ minHeight: 44 }}
                  type="text"
                  required
                  autoFocus
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="polNote">
                  Short Memory Note
                </label>
                <textarea
                  id="polNote"
                  className="cute-textarea"
                  style={{ minHeight: 92 }}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Best pastry on the block, rainy walk home..."
                />
              </div>

              <button
                type="button"
                className="btn-soft"
                style={{ minHeight: 44 }}
                disabled={exporting}
                onClick={() => void handleDownloadPng()}
              >
                <Download size={15} strokeWidth={2} aria-hidden="true" />
                <span>{exporting ? 'Creating image...' : 'Download Polaroid PNG'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="modal-foot">
          {existing && onDeleteMemory ? (
            <button
              type="button"
              className="btn-soft"
              style={{ minHeight: 44 }}
              onClick={() => void handleDelete()}
            >
              <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
              <span>Delete</span>
            </button>
          ) : (
            <span style={{ fontSize: 13, color: 'var(--ink-tertiary)' }}>
              Saved privately on this device.
            </span>
          )}

          <button
            type="submit"
            className="btn-primary"
            style={{ minHeight: 48, padding: '0 22px' }}
            disabled={saving}
          >
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Memory'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
};
