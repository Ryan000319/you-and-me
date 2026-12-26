import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareOrCopyLink, type SharePayload } from '../share';

const SAMPLE_PAYLOAD: SharePayload = {
  title: 'Vote on our date spot!',
  text: 'Tap Yes or Skip on these 5 spots to see where we match.',
  url: 'https://you-and-me.pages.dev/?play=abc123',
};

describe('shareOrCopyLink', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses navigator.share on mobile/touch environments and returns shared', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', {
      innerWidth: 390,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });

    const outcome = await shareOrCopyLink(SAMPLE_PAYLOAD);

    expect(outcome).toBe('shared');
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledWith(SAMPLE_PAYLOAD);
    expect(writeTextMock).not.toHaveBeenCalled();
  });

  it('returns cancelled without falling back to clipboard if navigator.share throws AbortError', async () => {
    const abortError = new Error('Share canceled by user');
    abortError.name = 'AbortError';
    const shareMock = vi.fn().mockRejectedValue(abortError);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', {
      innerWidth: 430,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });

    const outcome = await shareOrCopyLink(SAMPLE_PAYLOAD);

    expect(outcome).toBe('cancelled');
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).not.toHaveBeenCalled();
  });

  it('falls back to navigator.clipboard.writeText and returns copied on desktop', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', {
      innerWidth: 1440,
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });

    const outcome = await shareOrCopyLink(SAMPLE_PAYLOAD);

    expect(outcome).toBe('copied');
    expect(shareMock).not.toHaveBeenCalled();
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith(SAMPLE_PAYLOAD.url);
  });

  it('falls back to navigator.clipboard.writeText and returns copied when navigator.share is unavailable', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', {
      innerWidth: 390,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Linux; Android 15)',
      clipboard: { writeText: writeTextMock },
    });

    const outcome = await shareOrCopyLink(SAMPLE_PAYLOAD);

    expect(outcome).toBe('copied');
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith(SAMPLE_PAYLOAD.url);
  });

  it('falls back to clipboard if navigator.share rejects with a non-AbortError', async () => {
    const notAllowed = new Error('Share permission denied');
    notAllowed.name = 'NotAllowedError';
    const shareMock = vi.fn().mockRejectedValue(notAllowed);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', {
      innerWidth: 390,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });

    const outcome = await shareOrCopyLink(SAMPLE_PAYLOAD);

    expect(outcome).toBe('copied');
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith(SAMPLE_PAYLOAD.url);
  });
});
