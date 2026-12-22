import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  Check,
  EyeOff,
  Footprints,
  Eraser,
} from 'lucide-react';
import type { ScratchCoasterPrompt, WalkSpotToken } from '../types';

interface ScratchCoasterCardProps {
  prompt: ScratchCoasterPrompt;
  walkTokens: WalkSpotToken[];
  punchedTokenIds: string[];
  compact?: boolean;
  onPunchToken: (tokenId: string) => void;
  onSwapCoaster: () => void;
  onRevealComplete?: () => void;
}

export const ScratchCoasterCard: React.FC<ScratchCoasterCardProps> = ({
  prompt,
  walkTokens,
  punchedTokenIds,
  compact = false,
  onPunchToken,
  onSwapCoaster,
  onRevealComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const scratchSamplesRef = useRef(0);
  const [revealed, setRevealed] = useState(false);
  const [restingMode, setRestingMode] = useState(false);

  const paintFoilLayer = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);

    // Metallic rose-gold foil sheen
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#E7B5BE');
    grad.addColorStop(0.32, '#F3D2D8');
    grad.addColorStop(0.6, '#D99BA8');
    grad.addColorStop(0.84, '#F5D6DC');
    grad.addColorStop(1, '#CE8E9B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle brushed diagonal metallic shimmer lines
    ctx.strokeStyle = 'rgba(255, 250, 248, 0.28)';
    ctx.lineWidth = 1;
    for (let x = -height; x < width + height; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.7, height);
      ctx.stroke();
    }

    // Embossed center prompt text
    ctx.fillStyle = 'rgba(84, 42, 54, 0.78)';
    ctx.font = '700 13px "Quicksand", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RUB ROSE FOIL TO UNCOVER TABLE SPARK', width / 2, height / 2 - 9);
    ctx.font = '600 11.5px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(84, 42, 54, 0.62)';
    ctx.fillText('15-second micro-pact for two', width / 2, height / 2 + 11);
  }, []);

  // Reset foil whenever the coaster prompt swaps
  useEffect(() => {
    setRevealed(false);
    setRestingMode(false);
    scratchSamplesRef.current = 0;
    paintFoilLayer();
  }, [prompt.id, paintFoilLayer]);

  const checkScratchedCoverage = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16; // sample every 4th pixel for speed
      let total = 0;
      for (let i = 3; i < data.length; i += step) {
        total += 1;
        if (data[i] < 64) cleared += 1;
      }
      if (total > 0 && cleared / total >= 0.42) {
        setRevealed(true);
        onRevealComplete?.();
      }
    } catch {
      // Fallback if getImageData fails in headless mode
    }
  }, [revealed, onRevealComplete]);

  const scratchAtPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    scratchSamplesRef.current += 1;
    if (scratchSamplesRef.current % 6 === 0) {
      checkScratchedCoverage();
    }
  };

  const handleQuickScratch = () => {
    if (revealed) return;
    setRevealed(true);
    onRevealComplete?.();
  };

  const punchedSet = new Set(punchedTokenIds);

  return (
    <section
      className={`coaster-stage${compact ? ' is-compact' : ''}`}
      aria-label="Rose-Foil Table Spark Coaster"
    >
      {/* Coaster Header */}
      <div className="coaster-header">
        <div className="coaster-kicker">
          <Sparkles size={14} strokeWidth={2.1} />
          <span>Table Spark Coaster</span>
        </div>
        <div className="coaster-header-actions">
          {!revealed && (
            <button
              type="button"
              className="coaster-mini-btn"
              onClick={handleQuickScratch}
            >
              <Eraser size={13} strokeWidth={2} />
              <span>Quick Scratch</span>
            </button>
          )}
          <button
            type="button"
            className="coaster-mini-btn"
            onClick={onSwapCoaster}
            title="Swap coaster for a fresh spark"
          >
            <RefreshCw size={13} strokeWidth={2} />
            <span>Swap</span>
          </button>
        </div>
      </div>

      {/* Tactile Coaster Surface (or Resting Phones-Down Card) */}
      {restingMode ? (
        <div className="coaster-resting-card">
          <EyeOff size={20} strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
          <div>
            <div className="coaster-resting-title">Phones face-down — enjoy your table</div>
            <p className="coaster-resting-sub">
              Pact active: {prompt.pactTitle}. Pick your phone back up when it is time to stamp your Polaroid.
            </p>
          </div>
          <button
            type="button"
            className="btn-soft"
            style={{ height: 32, padding: '0 12px', fontSize: 13 }}
            onClick={() => setRestingMode(false)}
          >
            Peek Back
          </button>
        </div>
      ) : (
        <div className={`coaster-card-shell${revealed ? ' is-revealed' : ''}`}>
          {/* Underlying Letterpress Pact + Table Spark */}
          <div className="coaster-under-content">
            <div className="coaster-pact-badge">Micro-Pact</div>
            <h4 className="coaster-pact-title">{prompt.pactTitle}</h4>
            <p className="coaster-pact-detail">{prompt.pactDetail}</p>
            <div className="coaster-spark-divider" />
            <div className="coaster-spark-label">Table Spark</div>
            <p className="coaster-spark-question">"{prompt.sparkQuestion}"</p>
          </div>

          {/* Interactive HTML5 Rose-Foil Canvas Overlay */}
          {!revealed && (
            <canvas
              ref={canvasRef}
              width={340}
              height={168}
              className="coaster-foil-canvas"
              aria-label="Scratch rose foil to reveal table spark"
              onPointerDown={(e) => {
                isDrawingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                scratchAtPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!isDrawingRef.current) return;
                scratchAtPoint(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                isDrawingRef.current = false;
                checkScratchedCoverage();
              }}
              onPointerCancel={() => {
                isDrawingRef.current = false;
              }}
            />
          )}
        </div>
      )}

      {revealed && !restingMode && (
        <div className="coaster-footer-bar">
          <button
            type="button"
            className="btn-soft"
            style={{ height: 32, padding: '0 12px', fontSize: 13, width: '100%' }}
            onClick={() => setRestingMode(true)}
          >
            <EyeOff size={14} strokeWidth={2} />
            <span>Flip phone face-down &amp; enjoy dinner</span>
          </button>
        </div>
      )}

      {/* 3-Token Spot-It Walk Strip */}
      {walkTokens.length > 0 && (
        <div className="walk-strip-box">
          <div className="walk-strip-head">
            <span className="walk-strip-title">
              <Footprints size={14} strokeWidth={2} />
              <span>Stroll Spot-It Strip</span>
            </span>
            <span className="walk-strip-count tabular">
              {walkTokens.filter((t) => punchedSet.has(t.id)).length}/{walkTokens.length} punched
            </span>
          </div>
          <p className="walk-strip-hint">
            Glance once before walking, pocket your phone, and punch what you spotted together.
          </p>
          <div className="walk-token-list">
            {walkTokens.map((token) => {
              const punched = punchedSet.has(token.id);
              return (
                <button
                  key={token.id}
                  type="button"
                  className={`walk-token-chip${punched ? ' is-punched' : ''}`}
                  aria-pressed={punched}
                  onClick={() => onPunchToken(token.id)}
                >
                  <span className="walk-token-hole" aria-hidden="true">
                    {punched && <Check size={11} strokeWidth={2.8} />}
                  </span>
                  <span className="walk-token-text">{token.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
