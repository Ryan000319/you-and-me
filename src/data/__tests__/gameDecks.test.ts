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
  pickSuggestedStop2,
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

  it('preserves cuisine, openingHours, phone, and image from local OSM places', () => {
    const osmPlaces: Place[] = [
      makePlace({
        id: 'osm-matcha',
        name: 'Canal Matcha Kissa',
        category: 'matcha',
        cuisine: 'japanese;tea',
        openingHours: 'Tu-Su 11:00-21:00',
        phone: '+81 3-5555-0199',
        image: 'https://example.com/photos/canal-matcha.jpg',
        website: 'https://canalmatcha.example.com',
      }),
      makePlace({
        id: 'osm-ramen',
        name: 'Lantern Ramen Counter',
        category: 'ramen',
        cuisine: 'ramen;noodle',
        openingHours: 'Mo-Su 11:30-23:00',
        phone: '+81 3-5555-0144',
        image: 'https://example.com/photos/lantern-ramen.jpg',
      }),
      makePlace({
        id: 'osm-bare',
        name: 'Bare Sidewalk Tart',
        category: 'dessert',
        image: '',
      }),
    ];

    const hand = dealLocalDraftHand('cozy-15', osmPlaces, 'Nakameguro, Tokyo', midpoint, 4242);
    const matchaCard = hand.find((c) => c.placeId === 'osm-matcha');
    const ramenCard = hand.find((c) => c.placeId === 'osm-ramen');
    const bareCard = hand.find((c) => c.placeId === 'osm-bare');

    expect(matchaCard).toBeDefined();
    expect(matchaCard?.cuisine).toBe('japanese;tea');
    expect(matchaCard?.openingHours).toBe('Tu-Su 11:00-21:00');
    expect(matchaCard?.phone).toBe('+81 3-5555-0199');
    expect(matchaCard?.image).toBe('https://example.com/photos/canal-matcha.jpg');
    expect(matchaCard?.website).toBe('https://canalmatcha.example.com');

    expect(ramenCard).toBeDefined();
    expect(ramenCard?.cuisine).toBe('ramen;noodle');
    expect(ramenCard?.openingHours).toBe('Mo-Su 11:30-23:00');
    expect(ramenCard?.phone).toBe('+81 3-5555-0144');
    expect(ramenCard?.image).toBe('https://example.com/photos/lantern-ramen.jpg');

    expect(bareCard).toBeDefined();
    expect(bareCard?.cuisine).toBeUndefined();
    expect(bareCard?.openingHours).toBeUndefined();
    expect(bareCard?.phone).toBeUndefined();
    expect(bareCard?.image).toBeUndefined();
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

describe('pickSuggestedStop2', () => {
  const stop1 = {
    venueName: 'Menya Tsuki Ramen',
    lat: 35.6443,
    lng: 139.6991,
    neighborhood: 'Nakameguro',
  };

  it('excludes Stop 1 itself across places and cards and deduplicates matching venue names', () => {
    const places: Place[] = [
      makePlace({
        id: 'p-stop1',
        name: '  menya tsuki ramen ',
        category: 'ramen',
        lat: 35.6443,
        lng: 139.6991,
      }),
      makePlace({
        id: 'p-cafe',
        name: 'Canal Matcha Bar',
        category: 'matcha',
        lat: 35.6479, // ~400m north (~5 min walk)
        lng: 139.6991,
      }),
    ];
    const cards = dealLocalDraftHand(
      'cozy-15',
      [
        makePlace({
          id: 'c-stop1',
          name: 'Menya Tsuki Ramen',
          category: 'ramen',
          lat: 35.6443,
          lng: 139.6991,
        }),
        makePlace({
          id: 'c-dup',
          name: 'canal matcha bar',
          category: 'matcha',
          lat: 35.6479,
          lng: 139.6991,
        }),
      ],
      'Nakameguro, Tokyo',
      { lat: stop1.lat, lng: stop1.lng },
      101,
    );

    const suggestions = pickSuggestedStop2(stop1, cards, places, 5);
    const names = suggestions.map((s) => s.venueName.trim().toLowerCase());

    expect(names).not.toContain('menya tsuki ramen');
    expect(names.filter((n) => n === 'canal matcha bar')).toHaveLength(1);
  });

  it('computes realistic walking minutes and filters out venues beyond 25 minutes away', () => {
    const places: Place[] = [
      makePlace({
        id: 'p-nextdoor',
        name: 'Next-Door Gelato',
        category: 'dessert',
        lat: 35.64435,
        lng: 139.69915,
      }),
      makePlace({
        id: 'p-400m',
        name: 'Bridge Parfait Shop',
        category: 'dessert',
        lat: 35.6479, // ~400m => ~5 min at 4.8 km/h
        lng: 139.6991,
      }),
      makePlace({
        id: 'p-800m',
        name: 'Hillside Tea Room',
        category: 'matcha',
        lat: 35.6515, // ~800m => ~10 min at 4.8 km/h
        lng: 139.6991,
      }),
      makePlace({
        id: 'p-far',
        name: 'Cross-Town Patisserie',
        category: 'dessert',
        lat: 35.676, // ~3.5km => >25 min walk, excluded
        lng: 139.6991,
      }),
    ];

    const suggestions = pickSuggestedStop2(stop1, [], places, 5);
    const byId = new Map(suggestions.map((s) => [s.id, s]));

    expect(byId.has('p-far')).toBe(false);
    expect(byId.get('p-nextdoor')?.walkMinsFromStop1).toBe(2);
    expect(byId.get('p-400m')?.walkMinsFromStop1).toBeGreaterThanOrEqual(4);
    expect(byId.get('p-400m')?.walkMinsFromStop1).toBeLessThanOrEqual(6);
    expect(byId.get('p-800m')?.walkMinsFromStop1).toBeGreaterThanOrEqual(9);
    expect(byId.get('p-800m')?.walkMinsFromStop1).toBeLessThanOrEqual(11);
  });

  it('prioritizes walkable dessert, cafe, and evening-view venues over closer non-dessert or far options', () => {
    const places: Place[] = [
      makePlace({
        id: 'close-ramen',
        name: 'Next-Door Noodle Stall',
        category: 'ramen',
        lat: 35.6445, // ~2 min walk
        lng: 139.6991,
      }),
      makePlace({
        id: 'walkable-rooftop',
        name: 'Lantern Sky Terrace',
        category: 'rooftop',
        lat: 35.6501, // ~8 min walk
        lng: 139.6991,
      }),
      makePlace({
        id: 'walkable-cafe',
        name: 'Evening Matcha Bar',
        category: 'matcha',
        lat: 35.6493, // ~7 min walk
        lng: 139.6991,
      }),
      makePlace({
        id: 'walkable-dessert',
        name: 'Warm Tart Counter',
        category: 'dessert',
        lat: 35.6486, // ~6 min walk
        lng: 139.6991,
      }),
      makePlace({
        id: 'far-dessert',
        name: 'Faraway Cake House',
        category: 'dessert',
        lat: 35.68, // ~4km away (>25 min walk)
        lng: 139.6991,
      }),
    ];

    const top3 = pickSuggestedStop2(stop1, [], places, 3);
    expect(top3).toHaveLength(3);
    expect(top3.map((s) => s.id)).toEqual([
      'walkable-dessert',
      'walkable-cafe',
      'walkable-rooftop',
    ]);
    expect(top3.map((s) => s.categoryLabel)).toEqual([
      'Sweet Stop',
      'Nightcap Cafe',
      'Evening View',
    ]);

    const top4 = pickSuggestedStop2(stop1, [], places, 4);
    expect(top4).toHaveLength(4);
    expect(top4[3].id).toBe('close-ramen');
    expect(top4[3].categoryLabel).toBe('Stroll Stop');
  });
});
