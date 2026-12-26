import React, { useCallback, useEffect, useRef, useState } from 'react';
import { triggerLightHaptic } from '../utils/share';

export type BottomSheetDetent = 'peek' | 'half' | 'full';

export interface MobileBottomSheetProps {
  detent: BottomSheetDetent;
  onDetentChange: (detent: BottomSheetDetent) => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  ariaLabel?: string;
  children: React.ReactNode;
}

interface DragState {
  pointerId: number;
  startY: number;
  startHeight: number;
  liveHeight: number;
  lastY: number;
  lastTime: number;
  velocityY: number;
  hasMoved: boolean;
  captureEl: HTMLElement | null;
  lastNativeEvent: Event | null;
}

const PEEK_HEIGHT_PX = 112;
const MIN_DRAG_HEIGHT_PX = 88;
const DRAG_THRESHOLD_PX = 6;
const TOP_CLEARANCE_PX = 138;

function getContainerHeight(sheetEl: HTMLElement | null): number {
  const parentH = sheetEl?.parentElement?.getBoundingClientRect().height;
  if (parentH && parentH > 200) return parentH;
  if (typeof window !== 'undefined') return window.innerHeight || 760;
  return 760;
}

function resolveSnapDetent(
  liveHeight: number,
  velocityY: number,
  containerHeight: number,
  startDetent: BottomSheetDetent,
): BottomSheetDetent {
  const halfHeight = Math.round(containerHeight * 0.5);
  const fullHeight = Math.max(halfHeight + 90, containerHeight - TOP_CLEARANCE_PX);

  // Fast vertical flick detection (negative velocityY = flicking upward to expand)
  if (velocityY < -0.55) {
    if (startDetent === 'peek' && liveHeight > halfHeight + 48) return 'full';
    return startDetent === 'peek' ? 'half' : 'full';
  }
  if (velocityY > 0.55) {
    if (startDetent === 'full' && liveHeight < halfHeight - 48) return 'peek';
    return startDetent === 'full' ? 'half' : 'peek';
  }

  // Momentum-projected snap to nearest detent
  const projectedHeight = liveHeight - velocityY * 160;
  const targets: Array<{ key: BottomSheetDetent; height: number }> = [
    { key: 'peek', height: PEEK_HEIGHT_PX },
    { key: 'half', height: halfHeight },
    { key: 'full', height: fullHeight },
  ];

  let best = targets[0];
  let bestDist = Math.abs(projectedHeight - best.height);
  for (let i = 1; i < targets.length; i += 1) {
    const dist = Math.abs(projectedHeight - targets[i].height);
    if (dist < bestDist) {
      best = targets[i];
      bestDist = dist;
    }
  }
  return best.key;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  detent,
  onDetentChange,
  title,
  subtitle,
  headerRight,
  ariaLabel = 'Date Sheet',
  children,
}) => {
  const sheetRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const detentRef = useRef<BottomSheetDetent>(detent);
  detentRef.current = detent;

  const [isDragging, setIsDragging] = useState(false);
  const [dragHeight, setDragHeight] = useState<number | null>(null);

  const cycleDetent = useCallback(() => {
    const next: BottomSheetDetent =
      detentRef.current === 'half'
        ? 'full'
        : detentRef.current === 'full'
          ? 'peek'
          : 'half';
    triggerLightHaptic();
    onDetentChange(next);
  }, [onDetentChange]);

  const handleMoveCore = useCallback((clientY: number, pointerId: number, nativeEvent: Event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== pointerId) return;
    if (drag.lastNativeEvent === nativeEvent) return;
    drag.lastNativeEvent = nativeEvent;

    const dy = clientY - drag.startY;
    if (!drag.hasMoved) {
      if (Math.abs(dy) < DRAG_THRESHOLD_PX) return;
      drag.hasMoved = true;
      try {
        drag.captureEl?.setPointerCapture?.(pointerId);
      } catch {
        // Pointer capture may fail in synthetic test environments
      }
      setIsDragging(true);
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = Math.max(1, now - drag.lastTime);
    const instantVelocity = (clientY - drag.lastY) / dt;
    drag.velocityY = drag.velocityY * 0.45 + instantVelocity * 0.55;
    drag.lastY = clientY;
    drag.lastTime = now;

    const containerHeight = getContainerHeight(sheetRef.current);
    const maxHeight = Math.max(260, containerHeight - 116);
    const nextHeight = Math.round(
      Math.max(MIN_DRAG_HEIGHT_PX, Math.min(maxHeight, drag.startHeight - dy)),
    );
    drag.liveHeight = nextHeight;
    setDragHeight(nextHeight);
  }, []);

  const detachWindowListenersRef = useRef<(() => void) | null>(null);

  const finishDragCore = useCallback(
    (pointerId: number, cancelled: boolean, nativeEvent: Event) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== pointerId) return;
      if (drag.lastNativeEvent === nativeEvent) return;
      drag.lastNativeEvent = nativeEvent;

      detachWindowListenersRef.current?.();
      detachWindowListenersRef.current = null;
      dragRef.current = null;

      try {
        if (drag.captureEl?.hasPointerCapture?.(pointerId)) {
          drag.captureEl.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore release errors
      }

      if (drag.hasMoved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);

        if (!cancelled) {
          const containerHeight = getContainerHeight(sheetRef.current);
          const nextDetent = resolveSnapDetent(
            drag.liveHeight,
            drag.velocityY,
            containerHeight,
            detentRef.current,
          );
          if (nextDetent !== detentRef.current) {
            triggerLightHaptic();
          }
          onDetentChange(nextDetent);
        }

        setIsDragging(false);
        setDragHeight(null);
      }
    },
    [onDetentChange],
  );

  // Clean up any active window listeners on unmount
  useEffect(() => {
    return () => {
      detachWindowListenersRef.current?.();
      detachWindowListenersRef.current = null;
      dragRef.current = null;
    };
  }, []);

  const startPointerDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>, allowFromButtons: boolean) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const targetEl = e.target as HTMLElement | null;
      if (!allowFromButtons && targetEl?.closest('button, a, input, select, textarea')) {
        return;
      }

      const sheetEl = sheetRef.current;
      if (!sheetEl) return;

      detachWindowListenersRef.current?.();

      const startHeight = sheetEl.getBoundingClientRect().height;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      dragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startHeight,
        liveHeight: startHeight,
        lastY: e.clientY,
        lastTime: now,
        velocityY: 0,
        hasMoved: false,
        captureEl: e.currentTarget,
        lastNativeEvent: e.nativeEvent,
      };

      const onWinMove = (ev: PointerEvent) => {
        handleMoveCore(ev.clientY, ev.pointerId, ev);
      };
      const onWinUp = (ev: PointerEvent) => {
        finishDragCore(ev.pointerId, false, ev);
      };
      const onWinCancel = (ev: PointerEvent) => {
        finishDragCore(ev.pointerId, true, ev);
      };

      window.addEventListener('pointermove', onWinMove);
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinCancel);
      detachWindowListenersRef.current = () => {
        window.removeEventListener('pointermove', onWinMove);
        window.removeEventListener('pointerup', onWinUp);
        window.removeEventListener('pointercancel', onWinCancel);
      };
    },
    [finishDragCore, handleMoveCore],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      startPointerDrag(e, true);
    },
    [startPointerDrag],
  );

  const handleHeaderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      startPointerDrag(e, false);
    },
    [startPointerDrag],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      handleMoveCore(e.clientY, e.pointerId, e.nativeEvent);
    },
    [handleMoveCore],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      finishDragCore(e.pointerId, false, e.nativeEvent);
    },
    [finishDragCore],
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      finishDragCore(e.pointerId, true, e.nativeEvent);
    },
    [finishDragCore],
  );

  const detentClass =
    detent === 'peek' ? 'is-peek' : detent === 'full' ? 'is-full' : 'is-half';

  const grabberLabel =
    detent === 'full'
      ? 'Collapse sheet to map peek'
      : detent === 'half'
        ? 'Expand sheet to full height'
        : 'Expand sheet to half height';

  return (
    <section
      ref={sheetRef}
      className={`mobile-bottom-sheet ${detentClass}${isDragging ? ' is-dragging' : ''}`}
      style={dragHeight !== null ? { height: `${dragHeight}px` } : undefined}
      aria-label={ariaLabel}
    >
      <div
        className="mobile-sheet-handle"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <button
          type="button"
          data-sheet-grabber="true"
          aria-label={grabberLabel}
          onClick={() => {
            if (suppressClickRef.current) return;
            cycleDetent();
          }}
          style={{
            width: '100%',
            minHeight: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2px 0',
            background: 'transparent',
            border: 'none',
            cursor: isDragging ? 'grabbing' : 'grab',
          }}
        >
          <span className="mobile-sheet-grabber" aria-hidden="true" />
        </button>
      </div>

      {(title || subtitle || headerRight) && (
        <div
          className="mobile-sheet-header"
          style={{ touchAction: 'none' }}
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {title && (
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 15.5,
                  fontWeight: 800,
                  color: 'var(--ink-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {title}
              </span>
            )}
            {subtitle && (
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--ink-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {subtitle}
              </span>
            )}
          </div>
          {headerRight && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              {headerRight}
            </div>
          )}
        </div>
      )}

      <div className="mobile-sheet-body">{children}</div>
    </section>
  );
};
