import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles, RefreshCw, EyeOff, Eraser, ArrowLeft } from 'lucide-react';
import type { ScratchCoasterPrompt } from '../types';

interface ScratchCoasterCardProps {
  prompt: ScratchCoasterPrompt;
  onSwapCoaster: () => void;
  onBack?: () => void;
}

export const ScratchCoasterCard: React.FC<ScratchCoasterCardProps> = ({
  prompt,
  onSwapCoaster,
  onBack,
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

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#E7B5BE');
    grad.addColorStop(0.35, '#F3D2D8');
    grad.addColorStop(0.65, '#D99BA8');
    grad.addColorStop(1, '#CE8E9B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 250, 248, 0.28)';
    ctx.lineWidth = 1;
    for (let x = -height; x < width + height; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.7, height);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(84, 42, 54, 0.82)';
    ctx.font = '700 14px "Quicksand", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RUB TO REVEAL TABLE ICEBREAKER', width / 2, height / 2 - 10);
    ctx.font = '600 12px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(84, 42, 54, 0.65)';
    ctx.fillText('Or tap Reveal below', width / 2, height / 2 + 12);
  }, []);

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
      let total = 0;
      for (let i = 3; i < data.length; i += 16) {
        total += 1;
        if (data[i] < 64) cleared += 1;
      }
      if (total > 0 && cleared / total >= 0.38) {
        setRevealed(true);
      }
    } catch {
      // Ignore readback errors
    }
  }, [revealed]);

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
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    scratchSamplesRef.current += 1;
    if (scratchSamplesRef.current % 5 === 0) {
      checkScratchedCoverage();
    }
  };

  return (
    <section className="simple-subview" aria-label="Table Icebreaker">
      {onBack && (
        <button type="button" className="simple-back-link" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2.1} aria-hidden="true" />
          <span>Back to date</span>
        </button>
      )}

      <div className="simple-subview-head">
        <h3 className="simple-subview-title">Table Icebreaker</h3>
        <p className="simple-subview-sub">
          Scratch off one lighthearted prompt while you wait for your order.
        </p>
      </div>

      {restingMode ? (
        <div className="coaster-resting-card">
          <EyeOff size={22} strokeWidth={1.9} style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <div>
            <div className="coaster-resting-title">Now put phones away &amp; enjoy your date</div>
            <p className="coaster-resting-sub">
              {prompt.pactTitle} — have fun together.
            </p>
          </div>
          <button
            type="button"
            className="btn-soft"
            style={{ minHeight: 44 }}
            onClick={() => setRestingMode(false)}
          >
            Show prompt again
          </button>
        </div>
      ) : (
        <div className={`coaster-card-shell${revealed ? ' is-revealed' : ''}`}>
          <div className="coaster-under-content">
            <div className="coaster-pact-badge">Fun Challenge</div>
            <h4 className="coaster-pact-title">{prompt.pactTitle}</h4>
            <p className="coaster-pact-detail">{prompt.pactDetail}</p>
            <div className="coaster-spark-divider" />
            <div className="coaster-spark-label">Ask Each Other</div>
            <p className="coaster-spark-question">"{prompt.sparkQuestion}"</p>
          </div>

          {!revealed && (
            <canvas
              ref={canvasRef}
              width={360}
              height={190}
              className="coaster-foil-canvas"
              aria-label="Scratch rose foil to reveal table icebreaker"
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

      <div className="simple-coaster-actions">
        {!revealed ? (
          <button
            type="button"
            className="btn-primary"
            style={{ minHeight: 48, flex: 1 }}
            onClick={() => setRevealed(true)}
          >
            <Eraser size={16} strokeWidth={2} aria-hidden="true" />
            <span>Reveal</span>
          </button>
        ) : !restingMode ? (
          <button
            type="button"
            className="btn-primary"
            style={{ minHeight: 48, flex: 1 }}
            onClick={() => setRestingMode(true)}
          >
            <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
            <span>Put phones away</span>
          </button>
        ) : null}

        <button
          type="button"
          className="btn-soft"
          style={{ minHeight: 48 }}
          onClick={onSwapCoaster}
        >
          <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
          <span>Another idea</span>
        </button>
      </div>
    </section>
  );
};
