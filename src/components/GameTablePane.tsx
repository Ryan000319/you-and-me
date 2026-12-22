import React, { useMemo, useState } from 'react';
import {
  Heart,
  ShieldBan,
  Sparkles,
  Lock,
  Dices,
  Shuffle,
  Copy,
  Smartphone,
  CalendarPlus,
  Download,
  Camera,
  UserPlus,
  Compass,
  Wand2,
  Check,
  Mail,
  Loader2,
  MapPin,
} from 'lucide-react';
import {
  GAME_DECK_META,
  MYSTERY_CLUE_PRESETS,
  PLOT_TWIST_STAMPS,
  SCRATCH_COASTER_PROMPTS,
  WALK_SPOT_TOKENS,
  resolveAsymmetricMatch,
} from '../data/gameDecks';
import { buildEsriAerialTileUrl, exportMatchedStubPng } from '../services/photoVault';
import { downloadDateInviteIcs } from '../utils/ics';
import { buildPlayShareUrl } from '../utils/inviteUrl';
import type {
  AiProviderKey,
  BingoSquareId,
  DateInvitePayload,
  DealtDraftCard,
  FontPairingKey,
  GameDeckKey,
  GameStageMode,
  MysteryTrailStop,
  Place,
  PlayerDraftTurn,
  PlotTwistStamp,
  ThemeKey,
} from '../types';
import { MysterySealEnvelope } from './MysterySealEnvelope';
import { ScratchCoasterCard } from './ScratchCoasterCard';

export interface ActiveMatchOutcome {
  winnerCard: DealtDraftCard;
  activeTwist: PlotTwistStamp;
  matchType: 'jinx' | 'asymmetric-a' | 'asymmetric-b' | 'gacha';
  summary: string;
}

interface GameTablePaneProps {
  stageMode: GameStageMode;
  activeDeck: GameDeckKey;
  unlockedDecks: GameDeckKey[];
  dealtCards: DealtDraftCard[];
  deckSeed: number;
  areaLabel: string;
  midpoint: { lat: number; lng: number };
  partnerName: string;
  partnerJoined: boolean;
  activeProvider: AiProviderKey;
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  places: Place[];
  turn1: PlayerDraftTurn | null;
  turn2: PlayerDraftTurn | null;
  matchOutcome: ActiveMatchOutcome | null;
  mysteryStops: MysteryTrailStop[];
  activeTwistLabel?: string;
  isDealingCustom: boolean;
  compactIos?: boolean;
  onStageModeChange: (mode: GameStageMode) => void;
  onSelectDeck: (deck: GameDeckKey) => void;
  onRedealHand: () => void;
  onDealCustomDeck: (deckMood: string, twistMood: string) => Promise<void>;
  onCompleteTurn1: (turn: PlayerDraftTurn) => void;
  onCompleteTurn2: (turn: PlayerDraftTurn, outcome: ActiveMatchOutcome) => void;
  onGachaMatch: (outcome: ActiveMatchOutcome) => void;
  onResetDraft: () => void;
  onSealMysteryTrail: (stops: MysteryTrailStop[], twistLabel: string) => void;
  onUnsealMysteryStop: (stopId: string) => void;
  onStartOnDateFromMatch: (outcome: ActiveMatchOutcome) => void;
  onFocusCardOnMap: (card: DealtDraftCard) => void;
  onOpenPolaroidFromMatch: (
    venueName: string,
    neighborhood: string,
    city: string,
    lat: number,
    lng: number,
    plotTwist?: string,
    walkMinsYou?: number,
    walkMinsPartner?: number,
    bingoTags?: BingoSquareId[]
  ) => void;
  onOpenInviteTable: () => void;
  onOpenDateInviteForPlace: (placeId?: string) => void;
  onOpenAiSettings: () => void;
  onEarnBingoTag: (tag: BingoSquareId) => void;
  onToast: (msg: string) => void;
}

const DECK_ORDER: GameDeckKey[] = [
  'cozy-15',
  'golden-hour',
  'rainy-sanctuary',
  'late-sweet',
  'custom-ai',
];

const GM_MOODS = ['Cozy Under $15', 'Rainy Night', 'Sunset Stroll', 'Sweet Detour'];
const GM_TWISTS = ['Playful Mystery', 'Dessert First', 'Hidden Gem', 'Slow Walk'];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const GameTablePane: React.FC<GameTablePaneProps> = ({
  stageMode,
  activeDeck,
  unlockedDecks,
  dealtCards,
  deckSeed,
  areaLabel,
  midpoint,
  partnerName,
  partnerJoined,
  activeProvider,
  theme,
  fontPairing,
  turn1,
  matchOutcome,
  mysteryStops,
  activeTwistLabel,
  isDealingCustom,
  compactIos = false,
  onStageModeChange,
  onSelectDeck,
  onRedealHand,
  onDealCustomDeck,
  onCompleteTurn1,
  onCompleteTurn2,
  onGachaMatch,
  onResetDraft,
  onSealMysteryTrail,
  onUnsealMysteryStop,
  onStartOnDateFromMatch,
  onFocusCardOnMap,
  onOpenPolaroidFromMatch,
  onOpenInviteTable,
  onOpenDateInviteForPlace,
  onOpenAiSettings,
  onEarnBingoTag,
  onToast,
}) => {
  // Draft local token selection state
  const [doubleHeartId, setDoubleHeartId] = useState<string>('');
  const [goldenVetoId, setGoldenVetoId] = useState<string>('');
  const [twistOffset, setTwistOffset] = useState(0);
  const [selectedTwistId, setSelectedTwistId] = useState<string>(PLOT_TWIST_STAMPS[0].id);
  const [passCurtainOpen, setPassCurtainOpen] = useState(false);
  const [gachaSpinning, setGachaSpinning] = useState(false);

  // Pocket Game Master mood pills
  const [gmOpen, setGmOpen] = useState(false);
  const [gmMood, setGmMood] = useState(GM_MOODS[0]);
  const [gmTwist, setGmTwist] = useState(GM_TWISTS[0]);

  // Surprise Them (Split-Ticket Mystery Composer) state
  const [stop1CardId, setStop1CardId] = useState<string>('');
  const [stop2CardId, setStop2CardId] = useState<string>('');
  const [cluePresetIdx, setCluePresetIdx] = useState(0);
  const [customClue, setCustomClue] = useState(MYSTERY_CLUE_PRESETS[0].scentClue);
  const [customDress, setCustomDress] = useState(MYSTERY_CLUE_PRESETS[0].dressVibe);
  const [surpriseTwistId, setSurpriseTwistId] = useState<string>(PLOT_TWIST_STAMPS[1].id);

  // On-Date Coaster & 3-Token Walk Strip state
  const [coasterIdx, setCoasterIdx] = useState(0);
  const [punchedTokenIds, setPunchedTokenIds] = useState<string[]>([]);
  const [exportingStub, setExportingStub] = useState(false);

  const visibleTwists = useMemo(() => {
    const out: PlotTwistStamp[] = [];
    for (let i = 0; i < 4; i += 1) {
      out.push(PLOT_TWIST_STAMPS[(twistOffset + i) % PLOT_TWIST_STAMPS.length]);
    }
    return out;
  }, [twistOffset]);

  const activeCoaster = SCRATCH_COASTER_PROMPTS[coasterIdx % SCRATCH_COASTER_PROMPTS.length];
  const walkTokens = useMemo(() => WALK_SPOT_TOKENS.slice(0, 3), []);

  const isTurn2 = Boolean(turn1 && !matchOutcome);
  const currentPlayerLabel = isTurn2 ? partnerName || 'Maya' : 'You';
  const shortArea = areaLabel.split(',')[0].trim() || 'Halfway';

  const resolvedStop1 = useMemo(
    () => dealtCards.find((c) => c.id === stop1CardId) || dealtCards[0],
    [dealtCards, stop1CardId]
  );
  const resolvedStop2 = useMemo(
    () =>
      dealtCards.find((c) => c.id === stop2CardId && c.id !== resolvedStop1?.id) ||
      dealtCards.find((c) => c.id !== resolvedStop1?.id) ||
      dealtCards[1] ||
      dealtCards[0],
    [dealtCards, stop2CardId, resolvedStop1]
  );

  const handleToggleHeart = (cardId: string) => {
    setDoubleHeartId((prev) => (prev === cardId ? '' : cardId));
    if (goldenVetoId === cardId) setGoldenVetoId('');
  };

  const handleToggleVeto = (cardId: string) => {
    setGoldenVetoId((prev) => (prev === cardId ? '' : cardId));
    if (doubleHeartId === cardId) setDoubleHeartId('');
  };

  const clearLocalPicks = () => {
    setDoubleHeartId('');
    setGoldenVetoId('');
    setSelectedTwistId(
      PLOT_TWIST_STAMPS[(twistOffset + 1) % PLOT_TWIST_STAMPS.length].id
    );
  };

  const buildCurrentTurn = (): PlayerDraftTurn | null => {
    const chosenHeart = doubleHeartId || dealtCards[0]?.id;
    if (!chosenHeart) return null;
    return {
      playerName: currentPlayerLabel,
      doubleHeartId: chosenHeart,
      goldenVetoId: goldenVetoId || '',
      plotTwistId: selectedTwistId || PLOT_TWIST_STAMPS[0].id,
    };
  };

  const handleLockTurn1PassPhone = () => {
    const t1 = buildCurrentTurn();
    if (!t1) return;
    onCompleteTurn1(t1);
    clearLocalPicks();
    setPassCurtainOpen(true);
  };

  const handleLockTurn1CopyLink = () => {
    const t1 = buildCurrentTurn();
    if (!t1) return;
    onCompleteTurn1(t1);
    const url = buildPlayShareUrl({
      mode: 'draft',
      deck: activeDeck,
      areaLabel: shortArea,
      lat: midpoint.lat,
      lng: midpoint.lng,
      seed: deckSeed,
      cardIds: dealtCards.map((c) => c.id),
      turn1: t1,
    });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    onToast('Turn-1 ?play= link copied (<450B, zero signup). Send it to your partner!');
  };

  const handleFlipMatchTurn2 = () => {
    if (!turn1 || dealtCards.length === 0) return;
    const t2 = buildCurrentTurn();
    if (!t2) return;
    const result = resolveAsymmetricMatch(dealtCards, turn1, t2);
    onCompleteTurn2(t2, result);
    clearLocalPicks();
  };

  const handleSpinGacha = () => {
    if (dealtCards.length === 0 || gachaSpinning) return;
    setGachaSpinning(true);
    window.setTimeout(() => {
      const card = dealtCards[Math.floor(Math.random() * dealtCards.length)];
      const twist =
        PLOT_TWIST_STAMPS[Math.floor(Math.random() * PLOT_TWIST_STAMPS.length)];
      setGachaSpinning(false);
      onGachaMatch({
        winnerCard: card,
        activeTwist: twist,
        matchType: 'gacha',
        summary: `Gacha capsule popped ${card.venueName} paired with "${twist.label}".`,
      });
    }, 520);
  };

  const handleExportStubIcs = (outcome: ActiveMatchOutcome) => {
    const c = outcome.winnerCard;
    const invite: DateInvitePayload = {
      id: `match-${c.id}`,
      venueId: c.placeId || c.id,
      venueName: c.venueName,
      neighborhood: c.neighborhood,
      city: c.city,
      address: c.address,
      lat: c.lat,
      lng: c.lng,
      image: buildEsriAerialTileUrl(c.lat, c.lng, 16),
      rating: 4.9,
      priceLevel: c.budgetLabel,
      hostName: 'You',
      guestName: partnerName || 'Maya',
      dateISO: todayIso(),
      time24: '19:30',
      vibeTag: GAME_DECK_META[activeDeck].title,
      personalNote: `${outcome.summary} Plot twist: ${outcome.activeTwist.detail}`,
      theme,
      fontPairing,
      plotTwist: outcome.activeTwist.label,
    };
    downloadDateInviteIcs(invite, window.location.href);
    onToast('Calendar invite (.ics) downloaded for tonight.');
  };

  const handleDownloadStubPng = async (outcome: ActiveMatchOutcome) => {
    setExportingStub(true);
    try {
      const c = outcome.winnerCard;
      const blob = await exportMatchedStubPng({
        venueName: c.venueName,
        neighborhood: c.neighborhood,
        city: c.city,
        budgetLabel: c.budgetLabel,
        plotTwist: outcome.activeTwist.label,
        walkMinsYou: c.walkMinsYou,
        walkMinsPartner: c.walkMinsPartner,
        youName: 'You',
        partnerName: partnerName || 'Maya',
        matchLabel:
          outcome.matchType === 'jinx'
            ? 'INSTANT JINX MATCH'
            : outcome.matchType === 'gacha'
              ? 'CAPSULE SPIN MATCH'
              : 'HALFWAY DRAFT MATCH',
        dateLabel: todayIso(),
        theme,
      });
      if (!blob) {
        onToast('Story ticket PNG export unavailable in this browser.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `you-and-me-ticket-${todayIso()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('Privacy-safe Story Ticket PNG downloaded.');
    } finally {
      setExportingStub(false);
    }
  };

  const handleSealMysteryPlan = () => {
    if (!resolvedStop1) return;
    const chosenTwist =
      PLOT_TWIST_STAMPS.find((t) => t.id === surpriseTwistId) || PLOT_TWIST_STAMPS[0];
    const stops: MysteryTrailStop[] = [
      {
        id: `stop-1-${resolvedStop1.id}`,
        stopNumber: 1,
        label: 'First Table',
        venueName: resolvedStop1.venueName,
        neighborhood: resolvedStop1.neighborhood,
        address: resolvedStop1.address,
        lat: resolvedStop1.lat,
        lng: resolvedStop1.lng,
        clueText: customClue.trim() || resolvedStop1.clue,
        dressVibe: customDress.trim() || resolvedStop1.dressVibe,
        walkMins: resolvedStop1.walkMinsYou,
        sealed: true,
        placeId: resolvedStop1.placeId,
      },
    ];
    if (resolvedStop2 && resolvedStop2.id !== resolvedStop1.id) {
      stops.push({
        id: `stop-2-${resolvedStop2.id}`,
        stopNumber: 2,
        label: 'Secret Encore',
        venueName: resolvedStop2.venueName,
        neighborhood: resolvedStop2.neighborhood,
        address: resolvedStop2.address,
        lat: resolvedStop2.lat,
        lng: resolvedStop2.lng,
        clueText: resolvedStop2.clue,
        dressVibe: customDress.trim() || resolvedStop2.dressVibe,
        walkMins: resolvedStop2.walkMinsPartner,
        sealed: true,
        placeId: resolvedStop2.placeId,
      });
    }
    onSealMysteryTrail(stops, chosenTwist.label);
  };

  const handleCopySurpriseLink = () => {
    if (!resolvedStop1) return;
    const url = buildPlayShareUrl({
      mode: 'surprise',
      deck: activeDeck,
      areaLabel: shortArea,
      lat: midpoint.lat,
      lng: midpoint.lng,
      seed: deckSeed,
      cardIds: [resolvedStop1.id, ...(resolvedStop2 ? [resolvedStop2.id] : [])],
      mysteryClue: customClue.trim() || resolvedStop1.clue,
      dressVibe: customDress.trim() || resolvedStop1.dressVibe,
      stop1Name: resolvedStop1.venueName,
      stop2Clue: resolvedStop2?.clue,
    });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    onToast('Wax-sealed ?play= Mystery link copied — partner can crack it with zero signup!');
  };

  const handlePunchToken = (tokenId: string) => {
    setPunchedTokenIds((prev) =>
      prev.includes(tokenId) ? prev.filter((id) => id !== tokenId) : [...prev, tokenId]
    );
  };

  const hasActiveDate = Boolean(matchOutcome || mysteryStops.length > 0);
  const activeStageForTabs: 'draft' | 'surprise' | 'on-date' =
    stageMode === 'on-date'
      ? 'on-date'
      : stageMode === 'surprise'
        ? 'surprise'
        : 'draft';

  return (
    <aside
      className={`pane pane-game-table${activeStageForTabs === 'on-date' ? ' is-on-date' : ''}`}
      aria-label="Tonight's Couple Game Table"
    >
      {/* Stitched Linen Table Header */}
      <div className="game-table-head">
        {!compactIos && (
          <div className="game-table-head-top">
            <h2 className="game-table-title">Tonight’s Game Table</h2>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {partnerJoined && (
                <span className="monogram-stack" aria-label={`Playing with ${partnerName}`}>
                  <span className="monogram-ring">Y</span>
                  <span className="monogram-ring is-guest">
                    {(partnerName || 'M').charAt(0).toUpperCase()}
                  </span>
                </span>
              )}
              <button
                type="button"
                className="pill-action-btn"
                onClick={onOpenInviteTable}
              >
                <UserPlus size={14} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                <span>Invite</span>
              </button>
            </div>
          </div>
        )}

        <div className="game-door-tabs" role="tablist" aria-label="Game table modes">
          <button
            type="button"
            role="tab"
            aria-selected={activeStageForTabs === 'draft'}
            className={`game-door-btn${activeStageForTabs === 'draft' ? ' is-active' : ''}`}
            onClick={() => onStageModeChange('draft')}
          >
            <Heart size={13} strokeWidth={2.1} />
            <span>Play Together</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeStageForTabs === 'surprise'}
            className={`game-door-btn${activeStageForTabs === 'surprise' ? ' is-active' : ''}`}
            onClick={() => onStageModeChange('surprise')}
          >
            <Lock size={13} strokeWidth={2.1} />
            <span>Surprise Them</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeStageForTabs === 'on-date'}
            className={`game-door-btn${activeStageForTabs === 'on-date' ? ' is-active' : ''}`}
            onClick={() => onStageModeChange('on-date')}
          >
            <Sparkles size={13} strokeWidth={2.1} />
            <span>On-Date</span>
            {hasActiveDate && activeStageForTabs !== 'on-date' && (
              <span className="live-dot" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Scrollable Game Table Felt */}
      <div className="game-table-scroll">
        {/* ============================================================
            DOOR 1: PLAY TOGETHER (60s HALFWAY BLIND DRAFT + GACHA)
           ============================================================ */}
        {activeStageForTabs === 'draft' && (
          <>
            {/* Deck Selector Strip */}
            <div className="deck-selector-strip" role="group" aria-label="Date card decks">
              {DECK_ORDER.map((deckKey) => {
                const meta = GAME_DECK_META[deckKey];
                const unlocked = unlockedDecks.includes(deckKey);
                const isActive = activeDeck === deckKey;
                return (
                  <button
                    key={deckKey}
                    type="button"
                    className={`deck-pill-btn${isActive ? ' is-active' : ''}${!unlocked ? ' is-locked' : ''}`}
                    onClick={() => {
                      onSelectDeck(deckKey);
                      if (deckKey === 'custom-ai') setGmOpen(true);
                    }}
                    title={unlocked ? meta.subtitle : `Preview (${meta.badge} to unlock permanently)`}
                  >
                    {!unlocked && <Lock size={11} strokeWidth={2.2} />}
                    <span>{meta.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Pocket Game Master Compact Dealer (Replaces old Chatbot) */}
            <div className="gm-compact-bar">
              <div className="gm-bar-top">
                <button
                  type="button"
                  className="gm-kicker"
                  aria-expanded={gmOpen}
                  onClick={() => setGmOpen((v) => !v)}
                >
                  <Wand2 size={14} strokeWidth={2.1} style={{ color: 'var(--accent)' }} />
                  <span>
                    Pocket Game Master ·{' '}
                    {activeProvider === 'demo' ? 'Offline Curated' : 'BYO Gemini Ready'}
                  </span>
                </button>
                <div style={{ display: 'inline-flex', gap: 5 }}>
                  <button
                    type="button"
                    className="coaster-mini-btn"
                    onClick={onRedealHand}
                    title="Deal 5 fresh cards"
                  >
                    <Shuffle size={12} strokeWidth={2} />
                    <span>Redeal</span>
                  </button>
                  <button
                    type="button"
                    className="coaster-mini-btn"
                    onClick={() => setGmOpen((v) => !v)}
                  >
                    <span>{gmOpen ? 'Hide' : 'Custom'}</span>
                  </button>
                </div>
              </div>

              {gmOpen && (
                <>
                  <div className="gm-mood-row" role="group" aria-label="Deck mood">
                    {GM_MOODS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`gm-mood-pill${gmMood === m ? ' is-active' : ''}`}
                        onClick={() => setGmMood(m)}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="gm-mood-row" role="group" aria-label="Twist mood">
                    {GM_TWISTS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`gm-mood-pill${gmTwist === t ? ' is-active' : ''}`}
                        onClick={() => setGmTwist(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 33, padding: '0 12px', fontSize: 13, flex: 1 }}
                      disabled={isDealingCustom}
                      onClick={() => void onDealCustomDeck(gmMood, gmTwist)}
                    >
                      {isDealingCustom ? (
                        <Loader2 size={14} strokeWidth={2} className="spin-icon" />
                      ) : (
                        <Sparkles size={14} strokeWidth={2} />
                      )}
                      <span>
                        {isDealingCustom ? 'Dealing Local Deck...' : 'Deal Custom Local Deck'}
                      </span>
                    </button>
                    {activeProvider === 'demo' && (
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ height: 33, padding: '0 10px', fontSize: 12.5 }}
                        onClick={onOpenAiSettings}
                      >
                        Add Key
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* MATCHED TICKET STUB RESULT */}
            {matchOutcome ? (
              <div className="matched-stub-shell" aria-live="polite">
                <div className="matched-stub-pair">
                  <div className="matched-stub-left">
                    <span className="matched-stamp-kicker">
                      <Check size={13} strokeWidth={2.6} />
                      <span>
                        {matchOutcome.matchType === 'jinx'
                          ? 'Instant Jinx · It’s a Date'
                          : matchOutcome.matchType === 'gacha'
                            ? 'Capsule Pop · It’s a Date'
                            : 'It’s a Date · Halfway Match'}
                      </span>
                    </span>
                    <h3 className="matched-stub-title">
                      {matchOutcome.winnerCard.venueName}
                    </h3>
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--ink-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <MapPin size={13} strokeWidth={2} />
                      <span>
                        {matchOutcome.winnerCard.neighborhood} ·{' '}
                        {matchOutcome.winnerCard.budgetLabel}
                      </span>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.35 }}>
                      {matchOutcome.summary}
                    </p>
                  </div>

                  <div className="matched-stub-right">
                    <div className="matched-twist-box">
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                          color: 'var(--secondary)',
                        }}
                      >
                        Bound Plot Twist
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 14,
                          fontWeight: 700,
                          marginTop: 2,
                        }}
                      >
                        {matchOutcome.activeTwist.label}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {matchOutcome.activeTwist.detail}
                      </div>
                    </div>

                    <div
                      className="tabular"
                      style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-primary)' }}
                    >
                      You {matchOutcome.winnerCard.walkMinsYou}m ·{' '}
                      {partnerName || 'Maya'} {matchOutcome.winnerCard.walkMinsPartner}m walk
                    </div>
                  </div>
                </div>

                <div className="matched-actions-grid">
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 37, fontSize: 13.5, gridColumn: '1 / -1' }}
                    onClick={() => onStartOnDateFromMatch(matchOutcome)}
                  >
                    <Compass size={15} strokeWidth={2} />
                    <span>Start On-Date Mode (Unseal &amp; Coaster)</span>
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 35, fontSize: 13 }}
                    onClick={() => handleExportStubIcs(matchOutcome)}
                  >
                    <CalendarPlus size={14} strokeWidth={2} />
                    <span>Export .ics</span>
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 35, fontSize: 13 }}
                    disabled={exportingStub}
                    onClick={() => void handleDownloadStubPng(matchOutcome)}
                  >
                    <Download size={14} strokeWidth={2} />
                    <span>{exportingStub ? 'Saving...' : 'Story Ticket PNG'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-soft is-accent"
                    style={{ height: 35, fontSize: 13 }}
                    onClick={() =>
                      onOpenPolaroidFromMatch(
                        matchOutcome.winnerCard.venueName,
                        matchOutcome.winnerCard.neighborhood,
                        matchOutcome.winnerCard.city,
                        matchOutcome.winnerCard.lat,
                        matchOutcome.winnerCard.lng,
                        matchOutcome.activeTwist.label,
                        matchOutcome.winnerCard.walkMinsYou,
                        matchOutcome.winnerCard.walkMinsPartner,
                        [
                          'halfway-match',
                          ...(matchOutcome.winnerCard.budgetLabel === '$'
                            ? (['under-15'] as BingoSquareId[])
                            : []),
                          ...(matchOutcome.activeTwist.bingoTag
                            ? [matchOutcome.activeTwist.bingoTag]
                            : []),
                        ]
                      )
                    }
                  >
                    <Camera size={14} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                    <span>Stamp Polaroid</span>
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 35, fontSize: 13 }}
                    onClick={() => {
                      onResetDraft();
                      clearLocalPicks();
                    }}
                  >
                    <Shuffle size={14} strokeWidth={2} />
                    <span>Play Again</span>
                  </button>
                </div>
              </div>
            ) : passCurtainOpen ? (
              /* 1-PHONE PRIVACY CURTAIN BETWEEN TURN 1 & TURN 2 */
              <div className="privacy-curtain-card">
                <div className="privacy-seal-ring">
                  <img
                    src="/images/date-seal.png"
                    alt="Wax sealed Turn 1 picks"
                    width={68}
                    height={68}
                    className="wax-seal-img"
                  />
                </div>
                <div>
                  <h3 className="place-card-title" style={{ fontSize: 20 }}>
                    Turn 1 Sealed Under Wax
                  </h3>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Hand the screen to {partnerName || 'Maya'} — your Double-Heart, Golden Veto, and Plot Twist are hidden until the 3-2-1 Flip.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => setPassCurtainOpen(false)}
                >
                  <span>I’m {partnerName || 'Maya'} — Play Turn 2</span>
                </button>
              </div>
            ) : (
              /* ACTIVE DRAFT HAND (TURN 1 OR TURN 2) */
              <>
                <div className="draft-turn-banner">
                  <span className="draft-turn-badge">
                    <span
                      className={`draft-token-dot${isTurn2 ? ' is-partner' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {isTurn2
                        ? `Turn 2 (${partnerName || 'Maya'}): Secret Picks`
                        : 'Turn 1 (You): 1 Heart · 1 Veto · 1 Twist'}
                    </span>
                  </span>
                  <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    {shortArea}
                  </span>
                </div>

                {/* Patisserie Gacha Capsule Escape Hatch */}
                {!isTurn2 && (
                  <div className="gacha-capsule-bar">
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 13.5,
                          fontWeight: 700,
                        }}
                      >
                        Too tired to choose?
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        Spin 1 Patisserie Capsule for an instant Spot + Twist.
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`gacha-dial-btn${gachaSpinning ? ' is-spinning' : ''}`}
                      onClick={handleSpinGacha}
                      aria-label="Spin 1 Gacha Capsule for instant date match"
                      title="Spin 1 Capsule"
                    >
                      <Dices size={20} strokeWidth={2.1} />
                    </button>
                  </div>
                )}

                {/* 5 Walkable Perforated Ticket Cards */}
                <div className="ticket-card-list">
                  {dealtCards.map((card) => {
                    const isHearted = doubleHeartId === card.id;
                    const isVetoed = goldenVetoId === card.id;
                    const aerial =
                      card.aerialImage || buildEsriAerialTileUrl(card.lat, card.lng, 16);

                    return (
                      <article
                        key={card.id}
                        className={`ticket-card${isHearted ? ' is-hearted' : ''}${isVetoed ? ' is-vetoed' : ''}`}
                      >
                        <div
                          className="ticket-card-inner"
                          onClick={() => onFocusCardOnMap(card)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="ticket-aerial-cutout">
                            <img
                              src={aerial}
                              alt={`Aerial view of ${card.venueName}`}
                              width={56}
                              height={56}
                            />
                          </div>
                          <div className="ticket-card-body">
                            <div className="ticket-card-top">
                              <span className="ticket-card-title">{card.venueName}</span>
                              <span className="ticket-budget-pill tabular">{card.budgetLabel}</span>
                            </div>
                            <div className="ticket-card-sub">{card.title}</div>
                            <div className="ticket-walk-row tabular">
                              <span>{card.neighborhood}</span>
                              <span>
                                You {card.walkMinsYou}m · {partnerName || 'Maya'}{' '}
                                {card.walkMinsPartner}m
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="ticket-card-actions">
                          <button
                            type="button"
                            className={`ticket-token-btn${isHearted ? ' is-heart-active' : ''}`}
                            aria-pressed={isHearted}
                            onClick={() => handleToggleHeart(card.id)}
                          >
                            <Heart
                              size={13}
                              strokeWidth={2.1}
                              fill={isHearted ? 'currentColor' : 'none'}
                            />
                            <span>{isHearted ? 'Double-Hearted' : 'Double-Heart'}</span>
                          </button>

                          <button
                            type="button"
                            className={`ticket-token-btn${isVetoed ? ' is-veto-active' : ''}`}
                            aria-pressed={isVetoed}
                            onClick={() => handleToggleVeto(card.id)}
                          >
                            <ShieldBan size={13} strokeWidth={2.1} />
                            <span>{isVetoed ? 'Golden Vetoed' : 'Golden Veto'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Plot-Twist Stamp Selector */}
                <div className="twist-tray">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="field-label" style={{ marginBottom: 0 }}>
                      Your Hidden Plot-Twist Stamp
                    </span>
                    <button
                      type="button"
                      className="coaster-mini-btn"
                      onClick={() => setTwistOffset((n) => (n + 4) % PLOT_TWIST_STAMPS.length)}
                    >
                      <Shuffle size={11} strokeWidth={2} />
                      <span>More Twists</span>
                    </button>
                  </div>
                  <div className="twist-chips-grid">
                    {visibleTwists.map((tw) => {
                      const active = selectedTwistId === tw.id;
                      return (
                        <button
                          key={tw.id}
                          type="button"
                          className={`twist-stamp-btn${active ? ' is-active' : ''}`}
                          aria-pressed={active}
                          title={tw.detail}
                          onClick={() => setSelectedTwistId(tw.id)}
                        >
                          {tw.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Turn Submission Buttons */}
                {!isTurn2 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: '100%' }}
                      onClick={handleLockTurn1PassPhone}
                    >
                      <Smartphone size={15} strokeWidth={2} />
                      <span>Seal Turn 1 &amp; Pass to {partnerName || 'Maya'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ width: '100%' }}
                      onClick={handleLockTurn1CopyLink}
                    >
                      <Copy size={14} strokeWidth={2} />
                      <span>Copy ?play= Link for Partner’s Phone</span>
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 7 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 1 }}
                      onClick={handleFlipMatchTurn2}
                    >
                      <Sparkles size={15} strokeWidth={2} />
                      <span>3-2-1 Flip &amp; Reveal Match</span>
                    </button>
                    <button
                      type="button"
                      className="btn-soft"
                      onClick={() => {
                        onResetDraft();
                        clearLocalPicks();
                      }}
                    >
                      Reset
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ============================================================
            DOOR 2: SURPRISE THEM (SPLIT-TICKET / MYSTERY SEAL COMPOSER)
           ============================================================ */}
        {activeStageForTabs === 'surprise' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div className="draft-turn-banner">
              <span className="draft-turn-badge">
                <Lock size={14} strokeWidth={2.1} style={{ color: 'var(--accent)' }} />
                <span>Seal a 2-Stop Mystery Trail</span>
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Frosted clouds on map
              </span>
            </div>

            <div className="settings-card">
              <div>
                <label className="field-label" htmlFor="surpStop1">
                  Stop I · Main Table
                </label>
                <select
                  id="surpStop1"
                  className="cute-input"
                  value={resolvedStop1?.id || ''}
                  onChange={(e) => setStop1CardId(e.target.value)}
                >
                  {dealtCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.venueName} · {c.neighborhood} ({c.budgetLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="surpStop2">
                  Stop II · Secret Dessert / Stroll Encore
                </label>
                <select
                  id="surpStop2"
                  className="cute-input"
                  value={resolvedStop2?.id || ''}
                  onChange={(e) => setStop2CardId(e.target.value)}
                >
                  {dealtCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.venueName} · {c.neighborhood}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="field-label" htmlFor="surpClue" style={{ marginBottom: 4 }}>
                    Wax-Sealed Clue
                  </label>
                  <button
                    type="button"
                    className="coaster-mini-btn"
                    onClick={() => {
                      const nextIdx = (cluePresetIdx + 1) % MYSTERY_CLUE_PRESETS.length;
                      setCluePresetIdx(nextIdx);
                      setCustomClue(MYSTERY_CLUE_PRESETS[nextIdx].scentClue);
                      setCustomDress(MYSTERY_CLUE_PRESETS[nextIdx].dressVibe);
                    }}
                  >
                    <Shuffle size={11} strokeWidth={2} />
                    <span>Next Clue Idea</span>
                  </button>
                </div>
                <textarea
                  id="surpClue"
                  className="cute-textarea"
                  style={{ minHeight: 62 }}
                  value={customClue}
                  onChange={(e) => setCustomClue(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="surpDress">
                  Dress / Walking Alibi
                </label>
                <input
                  id="surpDress"
                  className="cute-input"
                  type="text"
                  value={customDress}
                  onChange={(e) => setCustomDress(e.target.value)}
                />
              </div>

              <div>
                <span className="field-label">Attached Plot Twist</span>
                <div className="twist-chips-grid">
                  {PLOT_TWIST_STAMPS.slice(0, 4).map((tw) => (
                    <button
                      key={tw.id}
                      type="button"
                      className={`twist-stamp-btn${surpriseTwistId === tw.id ? ' is-active' : ''}`}
                      onClick={() => setSurpriseTwistId(tw.id)}
                    >
                      {tw.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={handleSealMysteryPlan}
            >
              <Lock size={15} strokeWidth={2} />
              <span>Seal Trail onto Map &amp; Open On-Date</span>
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
              <button
                type="button"
                className="btn-soft"
                style={{ height: 36, fontSize: 13 }}
                onClick={handleCopySurpriseLink}
              >
                <Copy size={14} strokeWidth={2} />
                <span>Copy ?play= Link</span>
              </button>
              <button
                type="button"
                className="btn-soft is-accent"
                style={{ height: 36, fontSize: 13 }}
                onClick={() => onOpenDateInviteForPlace(resolvedStop1?.placeId)}
              >
                <Mail size={14} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                <span>Stationery Invite</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            DOOR 3: ON-DATE POCKET COMPANION (15s SCRATCH + UNSEAL)
           ============================================================ */}
        {activeStageForTabs === 'on-date' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mysteryStops.length > 0 ? (
              mysteryStops.map((stop) => (
                <MysterySealEnvelope
                  key={stop.id}
                  stop={stop}
                  plotTwist={activeTwistLabel || matchOutcome?.activeTwist.label}
                  compact={compactIos}
                  onUnseal={onUnsealMysteryStop}
                  onOpenStamp={() =>
                    onOpenPolaroidFromMatch(
                      stop.venueName,
                      stop.neighborhood,
                      shortArea,
                      stop.lat,
                      stop.lng,
                      activeTwistLabel || matchOutcome?.activeTwist.label,
                      stop.walkMins,
                      stop.walkMins + 1,
                      ['mystery-seal']
                    )
                  }
                  onToast={onToast}
                />
              ))
            ) : matchOutcome ? (
              <MysterySealEnvelope
                stop={{
                  id: `match-stop-${matchOutcome.winnerCard.id}`,
                  stopNumber: 1,
                  label: 'Tonight’s Table',
                  venueName: matchOutcome.winnerCard.venueName,
                  neighborhood: matchOutcome.winnerCard.neighborhood,
                  address: matchOutcome.winnerCard.address,
                  lat: matchOutcome.winnerCard.lat,
                  lng: matchOutcome.winnerCard.lng,
                  clueText: matchOutcome.winnerCard.clue,
                  dressVibe: matchOutcome.winnerCard.dressVibe,
                  walkMins: matchOutcome.winnerCard.walkMinsYou,
                  sealed: false,
                  placeId: matchOutcome.winnerCard.placeId,
                }}
                plotTwist={matchOutcome.activeTwist.label}
                compact={compactIos}
                onUnseal={() => {}}
                onOpenStamp={() =>
                  onOpenPolaroidFromMatch(
                    matchOutcome.winnerCard.venueName,
                    matchOutcome.winnerCard.neighborhood,
                    matchOutcome.winnerCard.city,
                    matchOutcome.winnerCard.lat,
                    matchOutcome.winnerCard.lng,
                    matchOutcome.activeTwist.label,
                    matchOutcome.winnerCard.walkMinsYou,
                    matchOutcome.winnerCard.walkMinsPartner,
                    ['halfway-match']
                  )
                }
                onToast={onToast}
              />
            ) : (
              <div className="settings-card" style={{ textAlign: 'center', padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Ready for Tonight’s Table</div>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Play a quick Halfway Draft or seal a Mystery Trail to load your stop envelopes here — or scratch a Table Spark Coaster right now!
                </p>
              </div>
            )}

            {/* HTML5 Canvas Rose-Foil Scratch-Off Coaster + 3-Token Walk Strip */}
            <ScratchCoasterCard
              prompt={activeCoaster}
              walkTokens={walkTokens}
              punchedTokenIds={punchedTokenIds}
              compact={compactIos}
              onPunchToken={handlePunchToken}
              onSwapCoaster={() =>
                setCoasterIdx((n) => (n + 1) % SCRATCH_COASTER_PROMPTS.length)
              }
              onRevealComplete={() => {
                if (activeCoaster.bingoTag) {
                  onEarnBingoTag(activeCoaster.bingoTag);
                }
              }}
            />

            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                const targetStop = mysteryStops[0];
                const targetCard = matchOutcome?.winnerCard || dealtCards[0];
                onOpenPolaroidFromMatch(
                  targetStop?.venueName || targetCard?.venueName || `${shortArea} Date Night`,
                  targetStop?.neighborhood || targetCard?.neighborhood || shortArea,
                  targetCard?.city || shortArea,
                  targetStop?.lat ?? targetCard?.lat ?? midpoint.lat,
                  targetStop?.lng ?? targetCard?.lng ?? midpoint.lng,
                  activeTwistLabel || matchOutcome?.activeTwist.label,
                  targetCard?.walkMinsYou ?? 9,
                  targetCard?.walkMinsPartner ?? 10,
                  [
                    ...(mysteryStops.length > 0 ? (['mystery-seal'] as BingoSquareId[]) : []),
                    ...(matchOutcome ? (['halfway-match'] as BingoSquareId[]) : []),
                    ...(activeCoaster.bingoTag ? [activeCoaster.bingoTag] : []),
                  ]
                );
              }}
            >
              <Camera size={15} strokeWidth={2} />
              <span>Stamp Tonight’s Polaroid</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
