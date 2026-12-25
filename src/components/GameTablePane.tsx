import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Navigation,
  Mail,
  Sparkles,
  Camera,
  Shuffle,
  Users,
  Copy,
  Smartphone,
  MapPin,
  Clock,
  Check,
  Heart,
  X,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import {
  PLOT_TWIST_STAMPS,
  SCRATCH_COASTER_PROMPTS,
} from '../data/gameDecks';
import { buildEsriAerialTileUrl } from '../services/photoVault';
import { buildPlayShareUrl } from '../utils/inviteUrl';
import type {
  DealtDraftCard,
  Place,
  PlaceCategory,
  PlayerDraftTurn,
} from '../types';
import { DirectionsMenu } from './DirectionsMenu';
import { PlacePhoto } from './PlacePhoto';
import { ScratchCoasterCard } from './ScratchCoasterCard';
import type { SavedDatePlan } from './HistorySidebar';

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
  onVibeFilterChange: (vibe: VibeFilterKey) => void;
  onNeedFreshCards: () => void;
  onFocusCard: (card: DealtDraftCard) => void;
  onPickSpot: (card: DealtDraftCard, dateIdea: string, matchedTogether?: boolean) => void;
  onClearChosenPlan: () => void;
  onClearIncomingTurn: () => void;
  onOpenSurpriseInvite: (plan: SavedDatePlan) => void;
  onOpenSaveMemory: (plan: SavedDatePlan) => void;
  onToast: (msg: string) => void;
}

type VotePhase = 'off' | 'turn1' | 'handoff' | 'privacy' | 'turn2';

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
  onVibeFilterChange,
  onNeedFreshCards,
  onFocusCard,
  onPickSpot,
  onClearChosenPlan,
  onClearIncomingTurn,
  onOpenSurpriseInvite,
  onOpenSaveMemory,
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
  }, [chosenPlan?.id]);

  const cardPrompt = useMemo(() => {
    if (!activeCard) return SIMPLE_DATE_IDEAS[0];
    return activeCard.subtitle || SIMPLE_DATE_IDEAS[safeIdx % SIMPLE_DATE_IDEAS.length];
  }, [activeCard, safeIdx]);

  const activeTwistIdea = useMemo(() => {
    if (!chosenPlan) return '';
    if (ideaOffset === 0) return chosenPlan.dateIdea;
    const combined = [
      ...SIMPLE_DATE_IDEAS,
      ...PLOT_TWIST_STAMPS.map((t) => `${t.label} — ${t.detail}`),
    ];
    return combined[(ideaOffset - 1) % combined.length];
  }, [chosenPlan, ideaOffset]);

  const activeCoaster = SCRATCH_COASTER_PROMPTS[coasterIdx % SCRATCH_COASTER_PROMPTS.length];
  const shortArea = areaLabel.split(',')[0].trim() || 'your area';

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

  const handleCopyPartnerVoteLink = () => {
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
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    onToast('Link copied! Send it to your partner so they can vote on their phone.');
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

                  {/* 1 Playful Date Twist with gentle optional Swap */}
                  <div className="date-idea-box">
                    <div className="date-idea-top">
                      <span className="date-idea-label">Date Idea</span>
                      <button
                        type="button"
                        className="simple-quiet-link"
                        onClick={() => setIdeaOffset((n) => n + 1)}
                      >
                        <RefreshCw size={12} strokeWidth={2.1} aria-hidden="true" />
                        <span>Swap twist</span>
                      </button>
                    </div>
                    <p className="date-idea-text">{activeTwistIdea}</p>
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
                src="/images/date-seal.png"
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
                onClick={handleCopyPartnerVoteLink}
              >
                <Copy size={16} strokeWidth={2} aria-hidden="true" />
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
                src="/images/date-seal.png"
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
           STATE 1: BROWSING (1 BIG SPOT CARD AT A TIME) OR 2-PLAYER VOTING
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
                    Spot {safeIdx + 1} of {Math.max(cards.length, 1)} · Tap Yes or Skip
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

          {/* ONE Spacious, Beautiful Spot Card */}
          {activeCard && (
            <article className="spotlight-card">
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

                <p className="spotlight-prompt">{cardPrompt}</p>
              </div>
            </article>
          )}

          {/* TWO Large (48px), Unmistakable Primary Buttons */}
          {votePhase === 'off' ? (
            <>
              <div className="spotlight-actions">
                <button
                  type="button"
                  className="btn-soft"
                  style={{ minHeight: 48, fontSize: 15.5 }}
                  onClick={handleSoloSkip}
                >
                  <X size={17} strokeWidth={2.1} aria-hidden="true" />
                  <span>Skip</span>
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 48, fontSize: 15.5 }}
                  onClick={handleSoloPick}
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
                onClick={() => handleVoteAnswer(false)}
              >
                <X size={17} strokeWidth={2.1} aria-hidden="true" />
                <span>Skip</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ minHeight: 48, fontSize: 15.5 }}
                onClick={() => handleVoteAnswer(true)}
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
