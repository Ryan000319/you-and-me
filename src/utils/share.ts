export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * Prefers the native iOS / mobile Web Share Sheet (`navigator.share`) when supported,
 * and gracefully falls back to copying the URL to the clipboard.
 */
export async function shareOrCopyLink(payload: SharePayload): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const isLikelyMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        window.innerWidth <= 960 ||
        /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || ''));

    if (isLikelyMobile) {
      try {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to clipboard copy if share sheet failed
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(payload.url);
      return 'copied';
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const el = document.createElement('textarea');
      el.value = payload.url;
      el.setAttribute('readonly', 'true');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}

/**
 * Gentle tactile tap feedback on devices supporting the Vibration API (safe no-op on iOS Safari).
 */
export function triggerLightHaptic(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(10);
    } catch {
      // Ignore unsupported environments
    }
  }
}
