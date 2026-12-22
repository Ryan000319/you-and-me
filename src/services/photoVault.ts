import type { PolaroidMemory, ThemeKey } from '../types';

const DB_NAME = 'you_and_me_polaroids_v1';
const STORE_NAME = 'memories';
const DB_VERSION = 1;

const memoryFallbackStore = new Map<string, PolaroidMemory>();

export interface MatchedStubExportOptions {
  venueName: string;
  neighborhood: string;
  city?: string;
  budgetLabel?: string;
  plotTwist?: string;
  walkMinsYou: number;
  walkMinsPartner: number;
  youName?: string;
  partnerName?: string;
  matchLabel?: string;
  dateLabel?: string;
  theme?: ThemeKey;
}

export interface PrivacySafeExportSummary {
  headline: string;
  subline: string;
  fairnessLine: string;
  twistLine?: string;
}

function stripEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generates a $0 Esri World Imagery aerial tile URL around `(lat, lng)`
 * for photo-free Polaroid postcards.
 */
export function buildEsriAerialTileUrl(
  lat: number,
  lng: number,
  zoom = 16,
): string {
  const safeLat = Math.max(-85, Math.min(85, lat));
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (safeLat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
}

/**
 * Builds privacy-safe display lines for story PNG exports — showing neighborhood
 * and walk minutes while strictly stripping raw coordinates.
 */
export function buildPrivacySafeStubSummary(
  opts: MatchedStubExportOptions,
): PrivacySafeExportSummary {
  const you = stripEmojis(opts.youName || 'You');
  const partner = stripEmojis(opts.partnerName || 'Partner');
  const locationParts = [
    stripEmojis(opts.neighborhood),
    opts.city ? stripEmojis(opts.city) : '',
  ].filter(Boolean);

  return {
    headline: stripEmojis(opts.venueName) || 'Tonight Date Spot',
    subline: locationParts.join(' · ') || 'Halfway Neighborhood',
    fairnessLine: `${you} ${Math.max(1, Math.round(opts.walkMinsYou))}m · ${partner} ${Math.max(1, Math.round(opts.walkMinsPartner))}m walk`,
    twistLine: opts.plotTwist ? stripEmojis(opts.plotTwist) : undefined,
  };
}

/**
 * Builds privacy-safe display lines for a Polaroid memory PNG export —
 * never including raw `lat` or `lng`.
 */
export function buildPrivacySafePolaroidSummary(
  memory: PolaroidMemory,
): PrivacySafeExportSummary {
  const you = stripEmojis(memory.youName || 'You');
  const partner = stripEmojis(memory.partnerName || 'Partner');
  const walkYou = memory.walkMinsYou ?? 9;
  const walkPartner = memory.walkMinsPartner ?? 10;
  const locationParts = [
    stripEmojis(memory.neighborhood),
    stripEmojis(memory.city),
  ].filter(Boolean);

  return {
    headline: stripEmojis(memory.venueName) || 'Our Date Night',
    subline: `${locationParts.join(', ')}${memory.dateISO ? ` · ${memory.dateISO}` : ''}`,
    fairnessLine: `${you} ${walkYou}m · ${partner} ${walkPartner}m walk`,
    twistLine: memory.plotTwist ? stripEmojis(memory.plotTwist) : undefined,
  };
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open Polaroid vault'));
  });
}

/**
 * Saves or updates a Polaroid memory in IndexedDB (with automatic in-memory fallback in Node/tests).
 */
export async function savePolaroidMemory(memory: PolaroidMemory): Promise<void> {
  const cleanMemory: PolaroidMemory = {
    ...memory,
    venueName: stripEmojis(memory.venueName),
    neighborhood: stripEmojis(memory.neighborhood),
    city: stripEmojis(memory.city),
    youNote: stripEmojis(memory.youNote),
    partnerNote: stripEmojis(memory.partnerNote),
    youName: stripEmojis(memory.youName || 'You'),
    partnerName: stripEmojis(memory.partnerName || 'Partner'),
  };

  if (!hasIndexedDb()) {
    memoryFallbackStore.set(cleanMemory.id, cleanMemory);
    return;
  }

  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(cleanMemory);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to save Polaroid memory'));
      };
    });
  } catch {
    memoryFallbackStore.set(cleanMemory.id, cleanMemory);
  }
}

/**
 * Loads all saved Polaroid memories, sorted newest-first (or by rankScore when sortBy === 'canon').
 */
export async function loadPolaroidMemories(
  sortBy: 'newest' | 'canon' = 'newest',
): Promise<PolaroidMemory[]> {
  const sortList = (items: PolaroidMemory[]): PolaroidMemory[] => {
    return [...items].sort((a, b) => {
      if (sortBy === 'canon') {
        return b.rankScore - a.rankScore || b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt || b.rankScore - a.rankScore;
    });
  };

  if (!hasIndexedDb()) {
    return sortList(Array.from(memoryFallbackStore.values()));
  }

  try {
    const db = await openVaultDb();
    const records = await new Promise<PolaroidMemory[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as PolaroidMemory[]) : []);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to load Polaroid memories'));
      };
    });
    return sortList(records);
  } catch {
    return sortList(Array.from(memoryFallbackStore.values()));
  }
}

/**
 * Deletes a Polaroid memory by ID from IndexedDB or fallback store.
 */
export async function deletePolaroidMemory(id: string): Promise<void> {
  memoryFallbackStore.delete(id);
  if (!hasIndexedDb()) return;

  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to delete Polaroid memory'));
      };
    });
  } catch {
    // Already removed from fallback store
  }
}

/**
 * Clears the in-memory fallback map (useful for isolated unit tests).
 */
export function clearPolaroidFallbackStore(): void {
  memoryFallbackStore.clear();
}

/**
 * Compresses an uploaded photo Blob client-side via `<canvas>` into a compact WebP data URL
 * (typically <45KB at 640px max dimension, quality 0.72) for $0 IndexedDB storage.
 */
export async function compressImageToWebpDataUrl(
  file: Blob,
  maxDim = 640,
  quality = 0.72,
): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas image compression requires a browser environment.');
  }

  const drawAndEncode = (
    source: CanvasImageSource,
    naturalWidth: number,
    naturalHeight: number,
  ): string => {
    const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight, 1));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable.');
    }

    ctx.drawImage(source, 0, 0, width, height);
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', Math.min(0.85, quality + 0.08));
  };

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawAndEncode(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement loader
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to decode image file.'));
      el.src = objectUrl;
    });
    return drawAndEncode(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// ---------------------------------------------------------------------------
// Privacy-Safe Story PNG Exporters (Zero raw lat/lng ever drawn!)
// ---------------------------------------------------------------------------

interface ExportPalette {
  paper: string;
  card: string;
  cardAlt: string;
  accent: string;
  pistachio: string;
  ink: string;
  muted: string;
  border: string;
}

function getExportPalette(theme: ThemeKey = 'patisserie'): ExportPalette {
  if (theme === 'lavender') {
    return {
      paper: '#201930',
      card: '#2C2342',
      cardAlt: '#362B4F',
      accent: '#F29CB4',
      pistachio: '#8CC9B0',
      ink: '#F8F2FC',
      muted: '#C8BBD9',
      border: '#4D3D6B',
    };
  }
  if (theme === 'peach') {
    return {
      paper: '#FFF8F0',
      card: '#FFFFFF',
      cardAlt: '#FFF0E1',
      accent: '#E07464',
      pistachio: '#5B9A82',
      ink: '#3C2822',
      muted: '#7B5E54',
      border: '#F0D5C2',
    };
  }
  return {
    paper: '#FFF7F5',
    card: '#FFFFFF',
    cardAlt: '#FDECF0',
    accent: '#D96380',
    pistachio: '#58977E',
    ink: '#3B252E',
    muted: '#7D5C68',
    border: '#F2D3DC',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

/**
 * Renders a privacy-safe 1080x1350 patisserie Matched Ticket Stub PNG
 * showing neighborhood and walk minutes (NEVER raw lat/lng).
 */
export async function exportMatchedStubPng(
  opts: MatchedStubExportOptions,
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const p = getExportPalette(opts.theme);
  const summary = buildPrivacySafeStubSummary(opts);

  // Cotton paper backdrop
  ctx.fillStyle = p.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle decorative border
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 48, 48, 984, 1254, 44);
  ctx.stroke();

  // Brand header
  ctx.fillStyle = p.accent;
  ctx.font = '700 32px Quicksand, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YOU & ME  ·  MATCHED TICKET STUB', 540, 134);

  // Main ticket card
  ctx.fillStyle = p.card;
  drawRoundedRect(ctx, 100, 190, 880, 920, 38);
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top rose-tinted split ribbon
  ctx.fillStyle = p.cardAlt;
  drawRoundedRect(ctx, 100, 190, 880, 220, 38);
  ctx.fill();

  // IT'S A DATE stamp pill
  ctx.fillStyle = p.accent;
  drawRoundedRect(ctx, 360, 236, 360, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 26px Fredoka, Quicksand, sans-serif';
  ctx.fillText(
    stripEmojis(opts.matchLabel || "IT'S A DATE").toUpperCase(),
    540,
    277,
  );

  if (opts.dateLabel) {
    ctx.fillStyle = p.muted;
    ctx.font = '600 26px Nunito, sans-serif';
    ctx.fillText(stripEmojis(opts.dateLabel), 540, 354);
  }

  // Perforated dashed seam
  ctx.save();
  ctx.setLineDash([12, 14]);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(130, 412);
  ctx.lineTo(950, 412);
  ctx.stroke();
  ctx.restore();

  // Ticket side notches
  ctx.fillStyle = p.paper;
  ctx.beginPath();
  ctx.arc(100, 412, 24, 0, Math.PI * 2);
  ctx.arc(980, 412, 24, 0, Math.PI * 2);
  ctx.fill();

  // Venue title
  ctx.fillStyle = p.ink;
  ctx.font = '700 56px Fredoka, Quicksand, sans-serif';
  const afterTitleY = wrapCanvasText(ctx, summary.headline, 540, 520, 760, 68, 2);

  // Neighborhood + budget (privacy-safe: zero coordinates!)
  ctx.fillStyle = p.muted;
  ctx.font = '600 30px Nunito, sans-serif';
  const metaText = [
    summary.subline,
    opts.budgetLabel ? stripEmojis(opts.budgetLabel) : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  ctx.fillText(metaText, 540, afterTitleY + 26);

  // Halfway walk fairness pill
  const fairY = afterTitleY + 90;
  ctx.fillStyle = p.cardAlt;
  drawRoundedRect(ctx, 210, fairY, 660, 76, 38);
  ctx.fill();
  ctx.fillStyle = p.ink;
  ctx.font = '700 28px Nunito, sans-serif';
  ctx.fillText(summary.fairnessLine, 540, fairY + 48);

  // Plot-twist ribbon
  if (summary.twistLine) {
    const twistY = fairY + 128;
    ctx.strokeStyle = p.pistachio;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 165, twistY, 750, 140, 26);
    ctx.stroke();

    ctx.fillStyle = p.pistachio;
    ctx.font = '700 22px Quicksand, sans-serif';
    ctx.fillText('ACTIVE PLOT-TWIST STAMP', 540, twistY + 46);

    ctx.fillStyle = p.ink;
    ctx.font = '600 30px Fraunces, Georgia, serif';
    wrapCanvasText(ctx, summary.twistLine, 540, twistY + 96, 680, 38, 2);
  }

  // Footer monogram
  ctx.fillStyle = p.muted;
  ctx.font = '600 24px Nunito, sans-serif';
  ctx.fillText('Planned together on You & Me  ·  No addresses exposed', 540, 1218);

  return canvasToPngBlob(canvas);
}

/**
 * Renders a privacy-safe 1080x1350 Polaroid keepsake card PNG with optional
 * embedded photo and dual-ink notes (NEVER raw lat/lng).
 */
export async function exportPolaroidCardPng(
  memory: PolaroidMemory,
  theme: ThemeKey = 'patisserie',
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const p = getExportPalette(theme);
  const summary = buildPrivacySafePolaroidSummary(memory);

  // Background
  ctx.fillStyle = p.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Polaroid mat card
  ctx.fillStyle = p.card;
  drawRoundedRect(ctx, 84, 74, 912, 1180, 28);
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Photo frame (square-ish top window)
  const frameX = 136;
  const frameY = 126;
  const frameW = 808;
  const frameH = 620;

  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 20);
  ctx.clip();

  const grad = ctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
  grad.addColorStop(0, p.cardAlt);
  grad.addColorStop(1, p.border);
  ctx.fillStyle = grad;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  if (memory.photoDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = memory.photoDataUrl!;
      });
      const scale = Math.max(frameW / img.width, frameH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = frameX + (frameW - drawW) / 2;
      const offsetY = frameY + (frameH - drawH) / 2;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    } catch {
      // Keep warm stationery gradient when image fails
    }
  } else {
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'center';
    ctx.font = '700 36px Fraunces, Georgia, serif';
    ctx.fillText(summary.headline, 540, frameY + frameH / 2 - 12);
    ctx.fillStyle = p.muted;
    ctx.font = '600 26px Nunito, sans-serif';
    ctx.fillText(summary.fairnessLine, 540, frameY + frameH / 2 + 40);
  }
  ctx.restore();

  // Title & neighborhood stamp (privacy-safe)
  ctx.textAlign = 'left';
  ctx.fillStyle = p.ink;
  ctx.font = '700 44px Fredoka, Quicksand, sans-serif';
  ctx.fillText(summary.headline.slice(0, 32), 140, 824);

  ctx.fillStyle = p.muted;
  ctx.font = '600 26px Nunito, sans-serif';
  ctx.fillText(`${summary.subline}  ·  ${summary.fairnessLine}`, 140, 868);

  // Dual-ink notes ("Two Perspectives, One Night")
  const youNote = stripEmojis(memory.youNote || 'Best table moment together.');
  const partnerNote = stripEmojis(memory.partnerNote || 'Already plotting the next seal.');

  ctx.fillStyle = p.accent;
  ctx.font = '700 22px Quicksand, sans-serif';
  ctx.fillText(`${stripEmojis(memory.youName || 'You').toUpperCase()} WROTE:`, 140, 944);
  ctx.fillStyle = p.ink;
  ctx.font = 'italic 600 28px Fraunces, Georgia, serif';
  wrapCanvasText(ctx, `"${youNote}"`, 140, 986, 800, 36, 2);

  ctx.fillStyle = p.pistachio;
  ctx.font = '700 22px Quicksand, sans-serif';
  ctx.fillText(`${stripEmojis(memory.partnerName || 'Partner').toUpperCase()} WROTE:`, 140, 1086);
  ctx.fillStyle = p.ink;
  ctx.font = 'italic 600 28px Fraunces, Georgia, serif';
  wrapCanvasText(ctx, `"${partnerNote}"`, 140, 1128, 800, 36, 2);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = p.muted;
  ctx.font = '600 22px Nunito, sans-serif';
  ctx.fillText('YOU & ME  ·  POLAROID PASSPORT', 540, 1296);

  return canvasToPngBlob(canvas);
}
