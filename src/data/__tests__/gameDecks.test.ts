import { describe, expect, it } from 'vitest';
import type { Place, PlayerDraftTurn } from '../../types';
import {
  BINGO_BOARD_SQUARES,
  DRAFT_CARD_TEMPLATES,
  GAME_DECK_META,
  MYSTERY_CLUE_PRESETS,
  PLOT_TWIST_STAMPS,
  SCRATCH_COASTER_PROMPTS,
  WALK_SPOT_TOKENS,
  checkBingoLines,
  dealLocalDraftHand,
  resolveAsymmetricMatch,
} from '../gameDecks';

const EMOJI_RE = /\p{Extended_Pictographic}/u;

function makePlace(overrides: Partial<Place> & { id: string; name: string }): Place {
  return {
    neighborhood: 'Nakameguro',
    city: 'Tokyo',
    address: '1-2-3 Aobadai',
    lat: 35.6443,
    lng: 139.6991,
    rating: 4.5,
    reviewCount: 40,
    priceLevel: '$$',
    walkMins: 9,
    openUntil: '22:00',
    category: 'matcha',
    image: '',
    quote: 'Quiet corner.',
    specialties: [],
    vibeTags: [],
    matchScore: 90,
    consensusCount: 1,
    socialProofs: {
      maps: { label: 'Maps', snippet: '' },
      xhs: { label: 'XHS', snippet: '' },
      tiktok: { label: 'TikTok', snippet: '' },
      instagram: { label: 'IG', snippet: '' },
      facebook: { label: 'FB', snippet: '' },
    },
    ...overrides,
  };
}

describe('gameDecks content invariants', () => {
  it('defines deck meta with expected starter and unlockable decks', () => {
    expect(GAME_DECK_META['cozy-15'].defaultUnlocked).toBe(true);
    expect(GAME_DECK_META['golden-hour'].defaultUnlocked).toBe(true);
    expect(GAME_DECK_META['rainy-sanctuary'].defaultUnlocked).toBe(false);
    expect(GAME_DECK_META['late-sweet'].defaultUnlocked).toBe(false);
    expect(GAME_DECK_META['custom-ai']).toBeDefined();
  });

  it('meets content volume counts across all game arrays', () => {
    expect(DRAFT_CARD_TEMPLATES.length).toBeGreaterThanOrEqual(36);
    for (const key of ['cozy-15', 'golden-hour', 'rainy-sanctuary', 'late-sweet'] as const) {
      const count = DRAFT_CARD_TEMPLATES.filter((c) => c.deck === key).length;
      expect(count).toBeGreaterThanOrEqual(9);
    }
    expect(PLOT_TWIST_STAMPS.length).toBeGreaterThanOrEqual(16);
    expect(SCRATCH_COASTER_PROMPTS.length).toBeGreaterThanOrEqual(24);
    expect(MYSTERY_CLUE_PRESETS.length).toBeGreaterThanOrEqual(16);
    expect(WALK_SPOT_TOKENS.length).toBeGreaterThanOrEqual(12);
    expect(BINGO_BOARD_SQUARES).toHaveLength(9);
  });

  it('contains unique IDs across all collections', () => {
    const checkUnique = (ids: string[]) => {
      expect(new Set(ids).size).toBe(ids.length);
    };
    checkUnique(DRAFT_CARD_TEMPLATES.map((x) => x.id));
    checkUnique(PLOT_TWIST_STAMPS.map((x) => x.id));
    checkUnique(SCRATCH_COASTER_PROMPTS.map((x) => x.id));
    checkUnique(MYSTERY_CLUE_PRESETS.map((x) => x.id));
    checkUnique(WALK_SPOT_TOKENS.map((x) => x.id));
    checkUnique(BINGO_BOARD_SQUARES.map((x) => x.id));
  });

  it('contains zero Unicode emojis across all deck copy', () => {
    const allText = JSON.stringify({
      GAME_DECK_META,
      DRAFT_CARD_TEMPLATES,
      PLOT_TWIST_STAMPS,
      SCRATCH_COASTER_PROMPTS,
      MYSTERY_CLUE_PRESETS,
      WALK_SPOT_TOKENS,
      BINGO_BOARD_SQUARES,
    });
    expect(EMOJI_RE.test(allText)).toBe(false);
  });
});

describe('checkBingoLines', () => {
  it('returns zero lines for partial stamps', () => {
    expect(checkBingoLines(['halfway-match', 'under-15'])).toEqual({
      completedLines: 0,
      unlockedDecks: [],
    });
  });

  it('unlocks rainy-sanctuary at 1 line and deduplicates inputs', () => {
    const res = checkBingoLines([
      'halfway-match',
      'halfway-match',
      'under-15',
      'mystery-seal',
    ]);
    expect(res.completedLines).toBe(1);
    expect(res.unlockedDecks).toEqual(['rainy-sanctuary']);
  });

  it('unlocks late-sweet at 2 or more lines', () => {
    const res = checkBingoLines([
      'halfway-match',
      'under-15',
      'mystery-seal',
      'dessert-first',
      'late-walk',
    ]);
    expect(res.completedLines).toBe(2);
    expect(res.unlockedDecks).toContain('rainy-sanctuary');
    expect(res.unlockedDecks).toContain('late-sweet');
  });
});

describe('dealLocalDraftHand', () => {
  const midpoint = { lat: 35.6443, lng: 139.6991 };

  it('deals exactly 5 deterministic cards for the same seed', () => {
    const places = [
      makePlace({ id: 'p1', name: 'Canal Matcha Bar', category: 'matcha', walkMins: 8 }),
      makePlace({ id: 'p2', name: 'Corner Ramen Lab', category: 'ramen', walkMins: 10 }),
      makePlace({ id: 'p3', name: 'Little Tart Oven', category: 'dessert', walkMins: 11 }),
    ];
    const handA = dealLocalDraftHand('cozy-15', places, 'Nakameguro, Tokyo', midpoint, 4242);
    const handB = dealLocalDraftHand('cozy-15', places, 'Nakameguro, Tokyo', midpoint, 4242);
    expect(handA).toHaveLength(5);
    expect(handA).toEqual(handB);
    for (const card of handA) {
      expect(card.venueName.length).toBeGreaterThan(0);
      expect(card.address.length).toBeGreaterThan(0);
      expect(card.walkMinsYou).toBeGreaterThanOrEqual(7);
      expect(card.walkMinsYou).toBeLessThanOrEqual(13);
      expect(card.walkMinsPartner).toBeGreaterThanOrEqual(7);
      expect(card.walkMinsPartner).toBeLessThanOrEqual(13);
    }
    const boundIds = handA.map((c) => c.placeId).filter(Boolean);
    expect(new Set(boundIds).size).toBe(boundIds.length);
    expect(handA.some((c) => c.venueName === 'Canal Matcha Bar')).toBe(true);
  });

  it('synthesizes 5 localized midpoint cards when places array is empty', () => {
    const hand = dealLocalDraftHand('golden-hour', [], 'Shibuya, Tokyo', midpoint, 777);
    expect(hand).toHaveLength(5);
    for (const card of hand) {
      expect(card.neighborhood).toContain('Shibuya');
      expect(Math.abs(card.lat - midpoint.lat)).toBeLessThan(0.01);
      expect(Math.abs(card.lng - midpoint.lng)).toBeLessThan(0.01);
    }
  });
});

describe('resolveAsymmetricMatch', () => {
  const hand = dealLocalDraftHand('cozy-15', [], 'Nakameguro', { lat: 35.6443, lng: 139.6991 }, 99);

  it('returns jinx when both partners Double-Heart the same non-vetoed card', () => {
    const turn1: PlayerDraftTurn = {
      playerName: 'Alex',
      doubleHeartId: hand[1].id,
      goldenVetoId: hand[0].id,
      plotTwistId: 'twist-dessert-first',
    };
    const turn2: PlayerDraftTurn = {
      playerName: 'Maya',
      doubleHeartId: hand[1].id,
      goldenVetoId: hand[4].id,
      plotTwistId: 'twist-one-spoon',
    };
    const res = resolveAsymmetricMatch(hand, turn1, turn2);
    expect(res.matchType).toBe('jinx');
    expect(res.winnerCard.id).toBe(hand[1].id);
    expect(res.activeTwist.id).toBe('twist-one-spoon');
    expect(EMOJI_RE.test(res.summary)).toBe(false);
  });

  it('honors golden vetoes and binds the other partner plot twist', () => {
    const turn1: PlayerDraftTurn = {
      playerName: 'Alex',
      doubleHeartId: hand[0].id,
      goldenVetoId: hand[3].id,
      plotTwistId: 'twist-scenic-detour',
    };
    const turn2: PlayerDraftTurn = {
      playerName: 'Maya',
      doubleHeartId: hand[2].id,
      goldenVetoId: hand[0].id, // vetoes partner A's heart
      plotTwistId: 'twist-corner-window',
    };
    const res = resolveAsymmetricMatch(hand, turn1, turn2);
    expect(res.matchType).toBe('asymmetric-b');
    expect(res.winnerCard.id).toBe(hand[2].id);
    expect(res.activeTwist.id).toBe('twist-scenic-detour');
  });

  it('resolves deterministically when both picks survive and binds the opposite twist', () => {
    const turn1: PlayerDraftTurn = {
      playerName: 'Alex',
      doubleHeartId: hand[0].id,
      goldenVetoId: hand[4].id,
      plotTwistId: 'twist-no-menu-peek',
    };
    const turn2: PlayerDraftTurn = {
      playerName: 'Maya',
      doubleHeartId: hand[2].id,
      goldenVetoId: hand[3].id,
      plotTwistId: 'twist-order-for-me',
    };
    const res1 = resolveAsymmetricMatch(hand, turn1, turn2);
    const res2 = resolveAsymmetricMatch(hand, turn1, turn2);
    expect(res1).toEqual(res2);
    if (res1.matchType === 'asymmetric-a') {
      expect(res1.winnerCard.id).toBe(hand[0].id);
      expect(res1.activeTwist.id).toBe('twist-order-for-me');
    } else {
      expect(res1.winnerCard.id).toBe(hand[2].id);
      expect(res1.activeTwist.id).toBe('twist-no-menu-peek');
    }
  });

  it('survives cleanly if both Double-Hearts are vetoed', () => {
    const turn1: PlayerDraftTurn = {
      playerName: 'Alex',
      doubleHeartId: hand[0].id,
      goldenVetoId: hand[1].id,
      plotTwistId: 'twist-rain-pact',
    };
    const turn2: PlayerDraftTurn = {
      playerName: 'Maya',
      doubleHeartId: hand[1].id,
      goldenVetoId: hand[0].id,
      plotTwistId: 'twist-late-loop',
    };
    const res = resolveAsymmetricMatch(hand, turn1, turn2);
    expect(res.winnerCard.id).not.toBe(hand[0].id);
    expect(res.winnerCard.id).not.toBe(hand[1].id);
    expect(res.activeTwist.id).toBe('twist-late-loop');
  });
});
