import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Navigation,
  Mail,
  Sparkles,
  Camera,
  Shuffle,
  Users,
  Share2,
  Smartphone,
  MapPin,
  Clock,
  Check,
  Heart,
  X,
  ChevronRight,
  RefreshCw,
  Phone,
  Globe,
  Utensils,
  Plus,
} from 'lucide-react';
import {
  PLOT_TWIST_STAMPS,
  SCRATCH_COASTER_PROMPTS,
  pickSuggestedStop2,
} from '../data/gameDecks';
import {
  generateAiDateTwist,
  isProviderConfigured,
} from '../services/aiService';
import { buildEsriAerialTileUrl } from '../services/photoVault';
import { buildPlayShareUrl } from '../utils/inviteUrl';
import { shareOrCopyLink, triggerLightHaptic } from '../utils/share';
import type {
  AppSettings,
  DateStop2,
  DealtDraftCard,
  Place,
  PlaceCategory,
  PlayerDraftTurn,
  SavedDatePlan,
} from '../types';
import { DirectionsMenu } from './DirectionsMenu';
import { PlacePhoto } from './PlacePhoto';
import { ScratchCoasterCard } from './ScratchCoasterCard';

export type VibeFilterKey = 'all' | 'cafe' | 'dinner' | 'walk';

const VIBE_OPTIONS: { key: VibeFilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'cafe', label: 'Cozy Cafe' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'walk', label: 'Sweet Walk' },
];

const SIMPLE_DATE_IDEAS: string[] = [
  'Grab a quiet corner seat and pick one treat or drink for each other.',
  'Take a slow 10-minute walk afterward with no set route and pick the coziest street.',
  'Split one item neither of you has tried before and rate the first bite at the same time.',
  'Skip checking reviews online and choose strictly from what smells best inside.',
  'Order dessert first and save the main story of your week for the second round.',
  'Find the best window table and make up backstories for two passing strangers.',
];

function categoryToPlainLabel(cat: PlaceCategory): string {
  if (cat === 'matcha' || cat === 'brunch') return 'Cozy Cafe';
  if (cat === 'dessert') return 'Sweet Stop';
  if (cat === 'ramen' || cat === 'pasta' || cat === 'bistro' || cat === 'fusion') return 'Dinner';
  if (cat === 'rooftop') return 'Evening View';
  return 'Date Spot';
}

function formatCuisineLabel(raw?: string): string | null {
  if (!raw) return null;
  const parts = raw
    .split(/[;,]/)
    .map((part) => part.replace(/_/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 2)
    .map((part) =>
      part.replace(/\b\w/g, (ch) => ch.toUpperCase())
    );
  return parts.length > 0 ? parts.join(' · ') : null;
}

function formatOpeningHoursLabel(raw?: string): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/\s*;\s*/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return cleaned.length > 48 ? `${cleaned.slice(0, 45).trim()}…` : cleaned;
}

function buildSafeTelHref(phone?: string): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 5) return null;
  return `tel:${cleaned}`;
}

function buildSafeWebsiteHref(website?: string): string | null {
  if (!website) return null;
  const trimmed = website.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function encodeVotesToTurn(yesIndices: number[], cards: DealtDraftCard[]): PlayerDraftTurn {
  const firstYesCard = cards[yesIndices[0]] || cards[0];
  return {
    playerName: 'Your Partner',
    doubleHeartId: firstYesCard?.id || '',
    goldenVetoId: '',
    plotTwistId: `votes:${yesIndices.join(',')}`,
  };
}

export function decodeVotesFromTurn(turn: PlayerDraftTurn | null, cards: DealtDraftCard[]): number[] {
  if (!turn) return [];
  if (turn.plotTwistId && turn.plotTwistId.startsWith('votes:')) {
    const raw = turn.plotTwistId.slice(6);
    if (!raw) return [];
    return raw
      .split(',')
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 0 && n < cards.length);
  }
  const idx = cards.findIndex((c) => c.id === turn.doubleHeartId);
  return idx >= 0 ? [idx] : [];
}

interface GameTablePaneProps {
  vibeFilter: VibeFilterKey;
  cards: DealtDraftCard[];
  deckSeed: number;
  areaLabel: string;
  midpoint: { lat: number; lng: number };
  focusedPlaceId?: string;
  chosenPlan: SavedDatePlan | null;
  incomingPartnerTurn: PlayerDraftTurn | null;
  compactIos?: boolean;
  nearbyPlaces?: Place[];
  settings?: AppSettings;
  onVibeFilterChange: (vibe: VibeFilterKey) => void;
  onNeedFreshCards: () => void;
  onFocusCard: (card: DealtDraftCard) => void;
  onPickSpot: (card: DealtDraftCard, dateIdea: string, matchedTogether?: boolean) => void;
  onClearChosenPlan: () => void;
  onClearIncomingTurn: () => void;
  onOpenSurpriseInvite: (plan: SavedDatePlan) => void;
  onOpenSaveMemory: (plan: SavedDatePlan) => void;
  onUpdatePlanStop2?: (planId: string, stop2: DateStop2 | undefined) => void;
  onUpdatePlanIdea?: (planId: string, newIdea: string) => void;
  onOpenSettings?: (tab?: 'style' | 'ai') => void;
  onToast: (msg: string) => void;
}

type VotePhase = 'off' | 'turn1' | 'handoff' | 'privacy' | 'turn2';

interface SwipeGestureRef {
  active: boolean;
  pointerId: number | null;
  startX: number;
  startY: number;
  locked: 'none' | 'horizontal' | 'vertical';
  lastDx: number;
}

const SWIPE_COMMIT_THRESHOLD = 84;
const SWIPE_STAMP_THRESHOLD = 28;

export const GameTablePane: React.FC<GameTablePaneProps> = ({
  vibeFilter,
  cards,
  deckSeed,
  areaLabel,
  midpoint,
  focusedPlaceId,
  chosenPlan,
  incomingPartnerTurn,
  compactIos = false,
  nearbyPlaces,
  settings,
  onVibeFilterChange,
  onNeedFreshCards,
  onFocusCard,
  onPickSpot,
  onClearChosenPlan,
  onClearIncomingTurn,
  onOpenSurpriseInvite,
  onOpenSaveMemory,
  onUpdatePlanStop2,
  onUpdatePlanIdea,
  onOpenSettings,
  onToast,
}) => {
  const [cardIdx, setCardIdx] = useState(0);
  const [votePhase, setVotePhase] = useState<VotePhase>(() =>
    incomingPartnerTurn ? 'turn2' : 'off'
  );
  const [turn1YesIndices, setTurn1YesIndices] = useState<number[]>([]);
  const [turn2YesIndices, setTurn2YesIndices] = useState<number[]>([]);

  // Progressive disclosure inside "It's a Date!"
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [icebreakerOpen, setIcebreakerOpen] = useState(false);
  const [coasterIdx, setCoasterIdx] = useState(0);
  const [ideaOffset, setIdeaOffset] = useState(0);
  const [stop2PickerOpen, setStop2PickerOpen] = useState(false);

  // Optional Custom AI Twist state
  const [aiTwistOpen, setAiTwistOpen] = useState(false);
  const [aiMood, setAiMood] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [localAiTwist, setLocalAiTwist] = useState<string | null>(null);

  // iOS Swipeable Spotlight Card gesture state
  const [swipeDx, setSwipeDx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const gestureRef = useRef<SwipeGestureRef>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    locked: 'none',
    lastDx: 0,
  });

  const showSwipeHint = useMemo(() => {
    if (compactIos) return true;
    if (typeof window === 'undefined') return false;
    return (
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      window.innerWidth <= 960
    );
  }, [compactIos]);

  // If an incoming ?play= partner turn arrives, jump cleanly to Turn 2
  useEffect(() => {
    if (incomingPartnerTurn) {
      setTurn1YesIndices(decodeVotesFromTurn(incomingPartnerTurn, cards));
      setTurn2YesIndices([]);
      setCardIdx(0);
      setVotePhase('turn2');
      setIcebreakerOpen(false);
    }
  }, [incomingPartnerTurn, cards]);

  // Reset card index safely when cards or vibe changes
  useEffect(() => {
    setCardIdx(0);
  }, [vibeFilter, deckSeed]);

  // Sync card index when user clicks a map pin during solo browsing
  useEffect(() => {
    if (!focusedPlaceId || chosenPlan || votePhase !== 'off') return;
    const matchedIdx = cards.findIndex((c) => c.id === focusedPlaceId);
    if (matchedIdx >= 0 && matchedIdx !== cardIdx % Math.max(cards.length, 1)) {
      setCardIdx(matchedIdx);
    }
  }, [focusedPlaceId, cards, chosenPlan, votePhase]);

  const safeIdx = cards.length > 0 ? cardIdx % cards.length : 0;
  const activeCard = cards[safeIdx];

  // Reset swipe offset cleanly whenever the visible card or vote phase changes
  useEffect(() => {
    gestureRef.current.active = false;
    gestureRef.current.pointerId = null;
    gestureRef.current.locked = 'none';
    gestureRef.current.lastDx = 0;
    setSwipeDx(0);
    setIsSwiping(false);
  }, [activeCard?.id, votePhase, chosenPlan?.id]);

  // Auto-highlight the currently viewed card on the center map
  useEffect(() => {
    if (!chosenPlan && activeCard && votePhase !== 'handoff' && votePhase !== 'privacy') {
      onFocusCard(activeCard);
    }
  }, [activeCard?.id, chosenPlan, votePhase]);

  // Reset sub-panels when switching plans
  useEffect(() => {
    setDirectionsOpen(false);
    setIcebreakerOpen(false);
    setIdeaOffset(0);
    setStop2PickerOpen(false);
    setAiTwistOpen(false);
    setAiMood('');
    setAiError(null);
    setLocalAiTwist(null);
  }, [chosenPlan?.id]);

  const cardPrompt = useMemo(() => {
    if (!activeCard) return SIMPLE_DATE_IDEAS[0];
    return activeCard.subtitle || SIMPLE_DATE_IDEAS[safeIdx % SIMPLE_DATE_IDEAS.length];
  }, [activeCard, safeIdx]);

  const combinedTwistIdeas = useMemo(
    () => [
      ...SIMPLE_DATE_IDEAS,
      ...PLOT_TWIST_STAMPS.map((t) => `${t.label} — ${t.detail}`),
    ],
    []
  );

  const activeTwistIdea = useMemo(() => {
    if (!chosenPlan) return '';
    if (localAiTwist) return localAiTwist;
    if (ideaOffset === 0) return chosenPlan.dateIdea;
    return combinedTwistIdeas[(ideaOffset - 1) % combinedTwistIdeas.length];
  }, [chosenPlan, ideaOffset, localAiTwist, combinedTwistIdeas]);

  const activeCoaster = SCRATCH_COASTER_PROMPTS[coasterIdx % SCRATCH_COASTER_PROMPTS.length];
  const shortArea = areaLabel.split(',')[0].trim() || 'your area';

  // Honest OSM venue metadata for active browsing card
  const activeCardCuisine = useMemo(
    () => formatCuisineLabel(activeCard?.cuisine),
    [activeCard?.cuisine]
  );
  const activeCardHours = useMemo(
    () => formatOpeningHoursLabel(activeCard?.openingHours),
    [activeCard?.openingHours]
  );

  // Honest OSM venue metadata for chosen plan (falling back only to exact nearby OSM match if saved plan predates fields)
  const chosenOsmFallback = useMemo(() => {
    if (!chosenPlan || !nearbyPlaces || nearbyPlaces.length === 0) return null;
    return (
      nearbyPlaces.find(
        (p) =>
          (chosenPlan.placeId && p.id === chosenPlan.placeId) ||
          p.name.trim().toLowerCase() === chosenPlan.venueName.trim().toLowerCase()
      ) || null
    );
  }, [chosenPlan, nearbyPlaces]);

  const chosenCuisineRaw = chosenPlan?.cuisine || chosenOsmFallback?.cuisine;
  const chosenHoursRaw = chosenPlan?.openingHours || chosenOsmFallback?.openingHours;
  const chosenPhoneRaw = chosenPlan?.phone || chosenOsmFallback?.phone;
  const chosenWebsiteRaw = chosenPlan?.website || chosenOsmFallback?.website;

  const chosenCuisine = useMemo(
    () => formatCuisineLabel(chosenCuisineRaw),
    [chosenCuisineRaw]
  );
  const chosenHours = useMemo(
    () => formatOpeningHoursLabel(chosenHoursRaw),
    [chosenHoursRaw]
  );
  const chosenTelHref = useMemo(
    () => buildSafeTelHref(chosenPhoneRaw),
    [chosenPhoneRaw]
  );
  const chosenWebsiteHref = useMemo(
    () => buildSafeWebsiteHref(chosenWebsiteRaw),
    [chosenWebsiteRaw]
  );

  // Multi-Stop Date Builder suggestions
  const stop2Suggestions = useMemo(() => {
    if (!chosenPlan) return [];
    return pickSuggestedStop2(chosenPlan, cards, nearbyPlaces || [], 3);
  }, [chosenPlan, cards, nearbyPlaces]);

  const hasGeminiKey = Boolean(settings && isProviderConfigured('gemini', settings));

  // Build DirectionsMenu place object from chosenPlan
  const chosenPlaceForDirections: Place | null = useMemo(() => {
    if (!chosenPlan) return null;
    return {
      id: chosenPlan.placeId || chosenPlan.id,
      name: chosenPlan.venueName,
      neighborhood: chosenPlan.neighborhood,
      city: chosenPlan.city,
      address: chosenPlan.address || chosenPlan.neighborhood,
      lat: chosenPlan.lat,
      lng: chosenPlan.lng,
      rating: 4.8,
      reviewCount: 0,
      priceLevel: '$$',
      walkMins: chosenPlan.walkMins,
      openUntil: '22:30',
      category: 'bistro',
      image: buildEsriAerialTileUrl(chosenPlan.lat, chosenPlan.lng, 16),
      quote: chosenPlan.dateIdea,
      specialties: [],
      vibeTags: [],
      matchScore: 98,
      consensusCount: 2,
      socialProofs: {
        maps: { label: '', snippet: '' },
        xhs: { label: '', snippet: '' },
        tiktok: { label: '', snippet: '' },
        instagram: { label: '', snippet: '' },
        facebook: { label: '', snippet: '' },
      },
    };
  }, [chosenPlan]);

  // --- Solo Browsing Handlers ---
  const handleSoloSkip = () => {
    if (safeIdx + 1 >= cards.length) {
      onNeedFreshCards();
      setCardIdx(0);
    } else {
      setCardIdx((i) => i + 1);
    }
  };

  const handleSoloPick = () => {
    if (!activeCard) return;
    onPickSpot(activeCard, cardPrompt, false);
  };

  const handleSurprisePick = () => {
    if (cards.length === 0) return;
    const pick = cards[Math.floor(Math.random() * cards.length)];
    const idea =
      SIMPLE_DATE_IDEAS[Math.floor(Math.random() * SIMPLE_DATE_IDEAS.length)];
    onPickSpot(pick, idea, false);
    onToast(`Picked ${pick.venueName} for you!`);
  };

  // --- Simple 2-Player Vote Handlers ---
  const startTwoPlayerVote = () => {
    onClearChosenPlan();
    setTurn1YesIndices([]);
    setTurn2YesIndices([]);
    setCardIdx(0);
    setVotePhase('turn1');
  };

  const cancelTwoPlayerVote = () => {
    setVotePhase('off');
    setTurn1YesIndices([]);
    setTurn2YesIndices([]);
    setCardIdx(0);
    onClearIncomingTurn();
  };

  const handleVoteAnswer = (liked: boolean) => {
    if (cards.length === 0) return;
    const isLast = safeIdx + 1 >= cards.length;

    if (votePhase === 'turn1') {
      const nextYes = liked ? [...turn1YesIndices, safeIdx] : turn1YesIndices;
      setTurn1YesIndices(nextYes);
      if (isLast) {
        setVotePhase('handoff');
      } else {
        setCardIdx(safeIdx + 1);
      }
      return;
    }

    if (votePhase === 'turn2') {
      const nextYes2 = liked ? [...turn2YesIndices, safeIdx] : turn2YesIndices;
      setTurn2YesIndices(nextYes2);
      if (isLast) {
        // Resolve mutual match cleanly
        const overlapIdx = nextYes2.find((i) => turn1YesIndices.includes(i));
        const winnerIdx =
          overlapIdx !== undefined
            ? overlapIdx
            : nextYes2[0] ?? turn1YesIndices[0] ?? 0;
        const winnerCard = cards[winnerIdx] || cards[0];
        const idea =
          SIMPLE_DATE_IDEAS[winnerIdx % SIMPLE_DATE_IDEAS.length];

        setVotePhase('off');
        onClearIncomingTurn();
        onPickSpot(winnerCard, idea, overlapIdx !== undefined);
        onToast(
          overlapIdx !== undefined
            ? `You both picked ${winnerCard.venueName}!`
            : `Matched on ${winnerCard.venueName} for tonight!`
        );
      } else {
        setCardIdx(safeIdx + 1);
      }
    }
  };

  const handleCopyPartnerVoteLink = async () => {
    const turn1Payload = encodeVotesToTurn(
      turn1YesIndices.length > 0 ? turn1YesIndices : [0],
      cards
    );
    const url = buildPlayShareUrl({
      mode: 'draft',
      deck: cards[0]?.deck || 'cozy-15',
      areaLabel: shortArea,
      lat: midpoint.lat,
      lng: midpoint.lng,
      seed: deckSeed,
      cardIds: cards.map((c) => c.id),
      cardSnapshots: cards.slice(0, 5).map((c) => ({
        id: c.id,
        venueName: c.venueName,
        neighborhood: c.neighborhood,
        lat: c.lat,
        lng: c.lng,
        category: c.category,
        walkMins: c.walkMinsYou,
        subtitle: c.subtitle,
      })),
      turn1: turn1Payload,
    });
    const outcome = await shareOrCopyLink({
      title: 'Vote on our date spot!',
      text: 'Tap Yes or Skip on these 5 spots to see where we match.',
      url,
    });
    if (outcome === 'shared') {
      onToast('Shared vote link!');
    } else if (outcome === 'copied') {
      onToast('Link copied! Send it to your partner so they can vote on their phone.');
    } else if (outcome === 'failed') {
      onToast('Could not share vote link — try copying from your browser.');
    }
  };

  // --- iOS Spotlight Card Swipe Gesture Handlers ---
  const handleCardPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select')) return;

    gestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: 'none',
      lastDx: 0,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.locked === 'none') {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        g.locked = 'horizontal';
        setIsSwiping(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic events
        }
      } else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        g.locked = 'vertical';
        return;
      } else {
        return;
      }
    }

    if (g.locked === 'horizontal') {
      const clampedDx = Math.max(-220, Math.min(220, dx));
      g.lastDx = clampedDx;
      setSwipeDx(clampedDx);
    }
  };

  const finishCardSwipe = (
    e: React.PointerEvent<HTMLElement>,
    cancelled: boolean
  ) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const wasHorizontal = g.locked === 'horizontal';
    const finalDx = g.lastDx;

    g.active = false;
    g.pointerId = null;
    g.locked = 'none';
    g.lastDx = 0;

    if (wasHorizontal) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }

    setIsSwiping(false);
    setSwipeDx(0);

    if (cancelled || !wasHorizontal) return;

    if (finalDx > SWIPE_COMMIT_THRESHOLD) {
      triggerLightHaptic();
      if (votePhase === 'off') {
        handleSoloPick();
      } else {
        handleVoteAnswer(true);
      }
    } else if (finalDx < -SWIPE_COMMIT_THRESHOLD) {
      triggerLightHaptic();
      if (votePhase === 'off') {
        handleSoloSkip();
      } else {
        handleVoteAnswer(false);
      }
    }
  };

  // --- Date Twist & AI Twist Handlers ---
  const handleSwapTwist = () => {
    if (!chosenPlan) return;
    const nextOffset = ideaOffset + 1;
    const nextIdea = combinedTwistIdeas[(nextOffset - 1) % combinedTwistIdeas.length];
    setLocalAiTwist(null);
    setIdeaOffset(nextOffset);
    onUpdatePlanIdea?.(chosenPlan.id, nextIdea);
  };

  const handleGenerateAiTwist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosenPlan || !settings) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await generateAiDateTwist(
        {
          venueName: chosenPlan.venueName,
          neighborhood: chosenPlan.neighborhood,
          category: chosenPlan.categoryLabel,
          cuisine: chosenCuisineRaw,
          mood: aiMood.trim() || undefined,
        },
        settings
      );
      if (res.ok && res.twist) {
        setIdeaOffset(0);
        setLocalAiTwist(res.twist);
        onUpdatePlanIdea?.(chosenPlan.id, res.twist);
        setAiTwistOpen(false);
        setAiMood('');
        onToast('Custom AI date twist ready!');
      } else {
        setAiError(res.error || 'Could not generate a twist right now.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleSelectStop2 = (option: DateStop2) => {
    if (!chosenPlan) return;
    triggerLightHaptic();
    onUpdatePlanStop2?.(chosenPlan.id, option);
    setStop2PickerOpen(false);
    onToast(`Added Stop 2: ${option.venueName} (${option.walkMinsFromStop1} min stroll)`);
  };

  const handleRemoveStop2 = () => {
    if (!chosenPlan) return;
    onUpdatePlanStop2?.(chosenPlan.id, undefined);
    setStop2PickerOpen(false);
    onToast('Removed Stop 2 from your date plan.');
  };

  return (
    <aside
      className={`pane simple-pane${compactIos ? ' is-compact' : ''}`}
      aria-label="Date Picker"
    >
      {/* =================================================================
          STATE 2: "IT'S A DATE!" (CHOSEN / MATCHED SPOT VIEW)
         ================================================================= */}
      {chosenPlan ? (
        <div className="simple-pane-scroll">
          {icebreakerOpen ? (
            <ScratchCoasterCard
              prompt={activeCoaster}
              onSwapCoaster={() =>
                setCoasterIdx((n) => (n + 1) % SCRATCH_COASTER_PROMPTS.length)
              }
              onBack={() => setIcebreakerOpen(false)}
            />
          ) : (
            <div className="date-chosen-wrap">
              <button
                type="button"
                className="simple-back-link"
                onClick={onClearChosenPlan}
              >
                <ArrowLeft size={16} strokeWidth={2.1} aria-hidden="true" />
                <span>Browse other spots</span>
              </button>

              {/* Spacious Celebration Card */}
              <article className="date-hero-card">
                <div className="date-hero-media">
                  <PlacePhoto
                    place={{
                      id: chosenPlan.placeId || chosenPlan.id,
                      name: chosenPlan.venueName,
                      city: chosenPlan.city,
                      lat: chosenPlan.lat,
                      lng: chosenPlan.lng,
                      image: chosenPlan.image,
                      website: chosenPlan.website,
                      wikimediaCommons: chosenPlan.wikimediaCommons,
                    }}
                    size="spotlight"
                    className="date-hero-img"
                  />
                  <span className="date-hero-pill">
                    <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                    <span>
                      {chosenPlan.matchedTogether ? 'You Both Picked It!' : 'It’s a Date!'}
                    </span>
                  </span>
                </div>

                <div className="date-hero-body">
                  <h2 className="date-hero-title">{chosenPlan.venueName}</h2>
                  <div className="date-hero-meta tabular">
                    <span className="meta-inline">
                      <MapPin size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{chosenPlan.neighborhood}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="meta-inline">
                      <Clock size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{chosenPlan.walkMins} min walk</span>
                    </span>
                  </div>

                  {/* Honest OSM Venue Details (Cuisine / Opening Hours) */}
                  {(chosenCuisine || chosenHours) && (
                    <div className="venue-meta-chips">
                      {chosenCuisine && (
                        <span className="venue-meta-chip">
                          <Utensils size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{chosenCuisine}</span>
                        </span>
                      )}
                      {chosenHours && (
                        <span className="venue-meta-chip" title={chosenHoursRaw}>
                          <Clock size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{chosenHours}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Honest Tap-to-Call / Website Links when present in OSM */}
                  {(chosenTelHref || chosenWebsiteHref) && (
                    <div className="venue-quick-links">
                      {chosenTelHref && (
                        <a href={chosenTelHref} className="venue-quick-link">
                          <Phone size={13} strokeWidth={2} aria-hidden="true" />
                          <span>Call venue</span>
                        </a>
                      )}
                      {chosenWebsiteHref && (
                        <a
                          href={chosenWebsiteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="venue-quick-link"
                        >
                          <Globe size={13} strokeWidth={2} aria-hidden="true" />
                          <span>Website</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* 1 Playful Date Twist with Swap + Optional AI Twist */}
                  <div className="date-idea-box">
                    <div className="date-idea-top">
                      <span className="date-idea-label">Date Idea</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <button
                          type="button"
                          className="simple-quiet-link"
                          onClick={handleSwapTwist}
                        >
                          <RefreshCw size={12} strokeWidth={2.1} aria-hidden="true" />
                          <span>Swap twist</span>
                        </button>
                        <button
                          type="button"
                          className="simple-quiet-link"
                          aria-expanded={aiTwistOpen}
                          onClick={() => {
                            setAiError(null);
                            setAiTwistOpen((v) => !v);
                          }}
                        >
                          <Sparkles size={12} strokeWidth={2.1} aria-hidden="true" />
                          <span>AI twist</span>
                        </button>
                      </div>
                    </div>
                    <p className="date-idea-text">{activeTwistIdea}</p>

                    {aiTwistOpen && (
                      <div className="ai-twist-box">
                        {hasGeminiKey ? (
                          <form className="ai-twist-form" onSubmit={(e) => void handleGenerateAiTwist(e)}>
                            <input
                              type="text"
                              placeholder="e.g. rainy cozy vibe, budget-friendly"
                              value={aiMood}
                              disabled={aiLoading}
                              aria-label="Mood for custom AI date twist"
                              onChange={(e) => setAiMood(e.target.value)}
                            />
                            <button
                              type="submit"
                              className="btn-primary"
                              style={{ minHeight: 38, padding: '0 14px', fontSize: 13.5, flexShrink: 0 }}
                              disabled={aiLoading}
                            >
                              {aiLoading ? 'Creating…' : 'Generate'}
                            </button>
                          </form>
                        ) : (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              fontSize: 13,
                              color: 'var(--ink-secondary)',
                              lineHeight: 1.4,
                            }}
                          >
                            <span>
                              Add your own free Google Gemini key in Settings to generate personalized AI date twists (completely optional).
                            </span>
                            {onOpenSettings && (
                              <button
                                type="button"
                                className="btn-soft"
                                style={{ alignSelf: 'flex-start', minHeight: 36, fontSize: 13 }}
                                onClick={() => onOpenSettings('ai')}
                              >
                                <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                                <span>Open AI Settings</span>
                              </button>
                            )}
                          </div>
                        )}
                        {aiError && (
                          <p
                            role="status"
                            style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}
                          >
                            {aiError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 1 Big Primary Button (48px): Get Directions */}
                  <div className="directions-anchor" style={{ width: '100%' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: '100%', minHeight: 48, fontSize: 15.5 }}
                      aria-expanded={directionsOpen}
                      onClick={() => setDirectionsOpen((v) => !v)}
                    >
                      <Navigation size={17} strokeWidth={2.1} aria-hidden="true" />
                      <span>Get Directions</span>
                    </button>
                    {directionsOpen && chosenPlaceForDirections && (
                      <DirectionsMenu
                        place={chosenPlaceForDirections}
                        onCopyCoords={(coords) => onToast(`Copied coordinates (${coords}).`)}
                        onClose={() => setDirectionsOpen(false)}
                      />
                    )}
                  </div>

                  {/* Multi-Stop Date Builder ("Add Stop 2: Dessert / Walk") */}
                  {(chosenPlan.stop2 || stop2Suggestions.length > 0) && (
                    <div className="stop2-box">
                      {chosenPlan.stop2 && !stop2PickerOpen ? (
                        <>
                          <div className="stop2-header">
                            <span className="date-idea-label">After-Date Stop</span>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                              {stop2Suggestions.length > 0 && (
                                <button
                                  type="button"
                                  className="simple-quiet-link"
                                  onClick={() => setStop2PickerOpen(true)}
                                >
                                  Swap
                                </button>
                              )}
                              <button
                                type="button"
                                className="simple-quiet-link"
                                onClick={handleRemoveStop2}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          <div className="stop2-active-row">
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontFamily: 'var(--font-display)',
                                  fontSize: 14.5,
                                  fontWeight: 700,
                                  color: 'var(--ink-primary)',
                                }}
                              >
                                Stop 2 · {chosenPlan.stop2.venueName}
                              </div>
                              <div
                                className="tabular"
                                style={{
                                  fontSize: 12.5,
                                  color: 'var(--ink-secondary)',
                                  marginTop: 2,
                                }}
                              >
                                {chosenPlan.stop2.walkMinsFromStop1} min stroll · {chosenPlan.stop2.categoryLabel}
                              </div>
                            </div>
                          </div>
                        </>
                      ) : stop2PickerOpen ? (
                        <>
                          <div className="stop2-header">
                            <span className="date-idea-label">Walkable Stop 2 Picks</span>
                            <button
                              type="button"
                              className="simple-quiet-link"
                              onClick={() => setStop2PickerOpen(false)}
                            >
                              Close
                            </button>
                          </div>
                          {stop2Suggestions.length > 0 ? (
                            <div className="stop2-options-list">
                              {stop2Suggestions.map((opt) => {
                                const isCurrent = chosenPlan.stop2?.id === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    className={`stop2-option-btn${isCurrent ? ' is-selected' : ''}`}
                                    onClick={() => handleSelectStop2(opt)}
                                  >
                                    <span
                                      style={{
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {opt.venueName}
                                    </span>
                                    <span
                                      className="tabular"
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 600,
                                        color: 'var(--ink-secondary)',
                                        flexShrink: 0,
                                      }}
                                    >
                                      {opt.walkMinsFromStop1} min · {opt.categoryLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                              No extra walkable spots found nearby yet.
                            </p>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          className="stop2-option-btn"
                          style={{ justifyContent: 'center', gap: 6 }}
                          onClick={() => setStop2PickerOpen(true)}
                        >
                          <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
                          <span>Add Stop 2 (Dessert / Walk)</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>

              {/* 3 Calm Progressive-Disclosure Action Cards */}
              <div className="calm-action-stack">
                <button
                  type="button"
                  className="calm-action-card"
                  onClick={() => onOpenSurpriseInvite(chosenPlan)}
                >
                  <span className="calm-action-icon" aria-hidden="true">
                    <Mail size={18} strokeWidth={1.9} />
                  </span>
                  <span className="calm-action-copy">
                    <strong>Send Surprise Invite</strong>
                    <span>Share a wax-sealed link or calendar invite</span>
                  </span>
                  <ChevronRight size={17} strokeWidth={2} className="calm-action-arrow" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="calm-action-card"
                  onClick={() => setIcebreakerOpen(true)}
                >
                  <span className="calm-action-icon" aria-hidden="true">
                    <Sparkles size={18} strokeWidth={1.9} />
                  </span>
                  <span className="calm-action-copy">
                    <strong>Table Icebreaker</strong>
                    <span>Scratch off 1 fun question at the table</span>
                  </span>
                  <ChevronRight size={17} strokeWidth={2} className="calm-action-arrow" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="calm-action-card"
                  onClick={() => onOpenSaveMemory(chosenPlan)}
                >
                  <span className="calm-action-icon" aria-hidden="true">
                    <Camera size={18} strokeWidth={1.9} />
                  </span>
                  <span className="calm-action-copy">
                    <strong>Save Polaroid Memory</strong>
                    <span>Keep a photo and note pinned to your map</span>
                  </span>
                  <ChevronRight size={17} strokeWidth={2} className="calm-action-arrow" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : votePhase === 'handoff' ? (
        /* 2-Player Vote: Turn 1 Done -> Send Link or Pass Phone */
        <div className="simple-pane-scroll">
          <div className="simple-handoff-card">
            <div className="privacy-seal-ring">
              <img
                src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                alt=""
                width={68}
                height={68}
                className="wax-seal-img"
              />
            </div>
            <h2 className="date-hero-title" style={{ fontSize: 23 }}>
              Your picks are ready
            </h2>
            <p className="simple-subview-sub" style={{ maxWidth: 290 }}>
              Now let your partner vote on the same 5 spots to reveal where you both want to go.
            </p>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', minHeight: 48 }}
                onClick={() => void handleCopyPartnerVoteLink()}
              >
                <Share2 size={16} strokeWidth={2} aria-hidden="true" />
                <span>Send Link to Partner</span>
              </button>
              <button
                type="button"
                className="btn-soft"
                style={{ width: '100%', minHeight: 48 }}
                onClick={() => setVotePhase('privacy')}
              >
                <Smartphone size={16} strokeWidth={2} aria-hidden="true" />
                <span>Pass Phone to Partner</span>
              </button>
            </div>

            <button
              type="button"
              className="simple-quiet-link"
              style={{ marginTop: 6 }}
              onClick={cancelTwoPlayerVote}
            >
              Cancel voting
            </button>
          </div>
        </div>
      ) : votePhase === 'privacy' ? (
        /* 2-Player Vote: Simple Privacy Curtain before Turn 2 */
        <div className="simple-pane-scroll">
          <div className="simple-handoff-card">
            <div className="privacy-seal-ring">
              <img
                src={`${import.meta.env.BASE_URL}images/date-seal.png`}
                alt=""
                width={68}
                height={68}
                className="wax-seal-img"
              />
            </div>
            <h2 className="date-hero-title" style={{ fontSize: 23 }}>
              Partner’s Turn
            </h2>
            <p className="simple-subview-sub" style={{ maxWidth: 280 }}>
              Tap Yes or Skip on 5 nearby spots to see what you both liked.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', minHeight: 48, marginTop: 6 }}
              onClick={() => {
                setCardIdx(0);
                setVotePhase('turn2');
              }}
            >
              <span>Start My Turn</span>
            </button>
          </div>
        </div>
      ) : (
        /* =================================================================
           STATE 1: BROWSING (1 BIG SWIPEABLE SPOT CARD) OR 2-PLAYER VOTING
           ================================================================= */
        <div className="simple-pane-scroll">
          {/* Clean Header */}
          <div className="simple-head">
            {votePhase === 'off' ? (
              <>
                <div className="simple-head-row">
                  <h2 className="simple-heading">Pick a Date</h2>
                  <span className="simple-count-pill tabular">
                    {safeIdx + 1} of {Math.max(cards.length, 1)}
                  </span>
                </div>

                {/* 4 Plain-English Vibe Chips */}
                <div className="vibe-chip-rail" role="group" aria-label="Filter by vibe">
                  {VIBE_OPTIONS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      className={`vibe-chip${vibeFilter === v.key ? ' is-active' : ''}`}
                      aria-pressed={vibeFilter === v.key}
                      onClick={() => onVibeFilterChange(v.key)}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="simple-head-row">
                <div>
                  <h2 className="simple-heading" style={{ fontSize: 22 }}>
                    {votePhase === 'turn1' ? 'Your Turn' : 'Partner’s Turn'}
                  </h2>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }} className="tabular">
                    Spot {safeIdx + 1} of {Math.max(cards.length, 1)} · Swipe or tap Yes / Skip
                  </p>
                </div>
                <button
                  type="button"
                  className="simple-quiet-link"
                  onClick={cancelTwoPlayerVote}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* ONE Spacious, Swipeable Spot Card */}
          {activeCard && (
            <>
              <article
                className={`spotlight-card${isSwiping ? ' is-swiping' : ''}`}
                style={
                  swipeDx !== 0
                    ? {
                        transform: `translate3d(${swipeDx}px, 0, 0) rotate(${(swipeDx * 0.035).toFixed(2)}deg)`,
                      }
                    : undefined
                }
                onPointerDown={handleCardPointerDown}
                onPointerMove={handleCardPointerMove}
                onPointerUp={(e) => finishCardSwipe(e, false)}
                onPointerCancel={(e) => finishCardSwipe(e, true)}
              >
                {swipeDx > SWIPE_STAMP_THRESHOLD && (
                  <span
                    className="swipe-stamp is-like"
                    style={{
                      opacity: Math.min(
                        1,
                        (swipeDx - SWIPE_STAMP_THRESHOLD) /
                          (SWIPE_COMMIT_THRESHOLD - SWIPE_STAMP_THRESHOLD)
                      ),
                    }}
                    aria-hidden="true"
                  >
                    {votePhase === 'off' ? 'PICK!' : 'YES!'}
                  </span>
                )}
                {swipeDx < -SWIPE_STAMP_THRESHOLD && (
                  <span
                    className="swipe-stamp is-skip"
                    style={{
                      opacity: Math.min(
                        1,
                        (-swipeDx - SWIPE_STAMP_THRESHOLD) /
                          (SWIPE_COMMIT_THRESHOLD - SWIPE_STAMP_THRESHOLD)
                      ),
                    }}
                    aria-hidden="true"
                  >
                    SKIP
                  </span>
                )}

                <div className="spotlight-media">
                  <PlacePhoto
                    place={{
                      id: activeCard.placeId || activeCard.id,
                      name: activeCard.venueName,
                      city: activeCard.city,
                      lat: activeCard.lat,
                      lng: activeCard.lng,
                      image: activeCard.image,
                      website: activeCard.website,
                      wikimediaCommons: activeCard.wikimediaCommons,
                    }}
                    size="spotlight"
                    className="spotlight-img"
                  />
                  <span className="spotlight-cat-badge">
                    {categoryToPlainLabel(activeCard.category)}
                  </span>
                </div>

                <div className="spotlight-body">
                  <h3 className="spotlight-title">{activeCard.venueName}</h3>
                  <div className="spotlight-meta tabular">
                    <span className="meta-inline">
                      <MapPin size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{activeCard.neighborhood}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="meta-inline">
                      <Clock size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{activeCard.walkMinsYou} min walk</span>
                    </span>
                  </div>

                  {/* Honest OSM Venue Details */}
                  {(activeCardCuisine || activeCardHours) && (
                    <div className="venue-meta-chips">
                      {activeCardCuisine && (
                        <span className="venue-meta-chip">
                          <Utensils size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{activeCardCuisine}</span>
                        </span>
                      )}
                      {activeCardHours && (
                        <span className="venue-meta-chip" title={activeCard.openingHours}>
                          <Clock size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{activeCardHours}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <p className="spotlight-prompt">{cardPrompt}</p>
                </div>
              </article>

              {showSwipeHint && (
                <p className="swipe-hint-row">Swipe left to skip · right to pick</p>
              )}
            </>
          )}

          {/* TWO Large (48px), Unmistakable Primary Buttons */}
          {votePhase === 'off' ? (
            <>
              <div className="spotlight-actions">
                <button
                  type="button"
                  className="btn-soft"
                  style={{ minHeight: 48, fontSize: 15.5 }}
                  onClick={() => {
                    triggerLightHaptic();
                    handleSoloSkip();
                  }}
                >
                  <X size={17} strokeWidth={2.1} aria-hidden="true" />
                  <span>Skip</span>
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 48, fontSize: 15.5 }}
                  onClick={() => {
                    triggerLightHaptic();
                    handleSoloPick();
                  }}
                >
                  <Heart size={17} strokeWidth={2.1} fill="currentColor" aria-hidden="true" />
                  <span>Pick This Spot</span>
                </button>
              </div>

              {/* Calm Footer Shortcuts */}
              <div className="spotlight-footer-links">
                <button
                  type="button"
                  className="spotlight-pill-shortcut"
                  onClick={startTwoPlayerVote}
                >
                  <Users size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Vote Together (2 Phones)</span>
                </button>

                <button
                  type="button"
                  className="simple-quiet-link"
                  style={{ minHeight: 40, padding: '0 8px' }}
                  onClick={handleSurprisePick}
                >
                  <Shuffle size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Surprise us with 1 random pick</span>
                </button>
              </div>
            </>
          ) : (
            <div className="spotlight-actions">
              <button
                type="button"
                className="btn-soft"
                style={{ minHeight: 48, fontSize: 15.5 }}
                onClick={() => {
                  triggerLightHaptic();
                  handleVoteAnswer(false);
                }}
              >
                <X size={17} strokeWidth={2.1} aria-hidden="true" />
                <span>Skip</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ minHeight: 48, fontSize: 15.5 }}
                onClick={() => {
                  triggerLightHaptic();
                  handleVoteAnswer(true);
                }}
              >
                <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                <span>Yes!</span>
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
