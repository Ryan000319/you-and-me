import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, SlidersHorizontal, X, Award, Camera, Sparkles } from 'lucide-react';
import {
  BINGO_BOARD_SQUARES,
  GAME_DECK_META,
  checkBingoLines,
  dealLocalDraftHand,
} from './data/gameDecks';
import { DEFAULT_MIDPOINT } from './data/seedData';
import type { ActiveLocationContext } from './services/aiService';
import { dealCustomGameDeck, handleOpenRouterCallback } from './services/aiService';
import {
  checkGeolocationPermission,
  createMidpointAroundArea,
  detectEdgeLocation,
  detectUserLocation,
  fetchNearbyDiningPlaces,
  haversineDistanceKm,
  reverseGeocode,
} from './services/geocoding';
import {
  buildEsriAerialTileUrl,
  deletePolaroidMemory,
  loadPolaroidMemories,
  savePolaroidMemory,
} from './services/photoVault';
import {
  createSharedRoom,
  getSyncMode,
  joinSharedRoom,
  leaveSharedRoom,
  syncRoomMapState,
  type RoomStateSnapshot,
  type SyncMode,
} from './services/roomSync';
import {
  loadCustomPlaces,
  loadSettings,
  loadThreads,
  saveCustomPlaces,
  saveSettings,
  saveThreads,
} from './services/storage';
import type {
  AppSettings,
  BingoSquareId,
  DateInvitePayload,
  DateThread,
  DealtDraftCard,
  GameDeckKey,
  GameStageMode,
  MysteryTrailStop,
  Place,
  PlayerDraftTurn,
  PolaroidMemory,
  ThemeKey,
} from './types';
import {
  parseInviteFromSearch,
  parsePlayFromSearch,
  parseTableFromSearch,
} from './utils/inviteUrl';
import { DynamicIsland } from './components/DynamicIsland';
import { HistorySidebar } from './components/HistorySidebar';
import { MapCanvas } from './components/MapCanvas';
import { GameTablePane, type ActiveMatchOutcome } from './components/GameTablePane';
import {
  PolaroidPassportModal,
  type PolaroidDraftSeed,
} from './components/PolaroidPassportModal';
import { SettingsModal } from './components/SettingsModal';
import { InviteTableModal } from './components/InviteTableModal';
import { DateInviteModal } from './components/DateInviteModal';
import { StandaloneInviteView } from './components/StandaloneInviteView';

const THEME_COLORS: Record<ThemeKey, string> = {
  patisserie: '#FFF7F5',
  peach: '#FFF8F0',
  lavender: '#251D36',
};

const BINGO_STORAGE_KEY = 'you_and_me.v1.bingo_stamps';

function loadStampedBingoIds(): BingoSquareId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BINGO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(BINGO_BOARD_SQUARES.map((sq) => sq.id));
    return parsed.filter((id): id is BingoSquareId => valid.has(id as BingoSquareId));
  } catch {
    return [];
  }
}

function saveStampedBingoIds(ids: BingoSquareId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore private-mode storage errors
  }
}

function cardToMapPlace(card: DealtDraftCard): Place {
  return {
    id: card.id,
    name: card.venueName,
    neighborhood: card.neighborhood,
    city: card.city,
    address: card.address,
    lat: card.lat,
    lng: card.lng,
    rating: 4.8,
    reviewCount: 0,
    priceLevel: (['$', '$$', '$$$', '$$$$'].includes(card.budgetLabel)
      ? card.budgetLabel
      : '$$') as Place['priceLevel'],
    walkMins: card.walkMinsYou,
    openUntil: '22:30',
    category: card.category,
    image: card.aerialImage || buildEsriAerialTileUrl(card.lat, card.lng, 16),
    quote: card.subtitle,
    specialties: [card.title],
    vibeTags: [card.dressVibe],
    matchScore: 96,
    consensusCount: 2,
    socialProofs: {
      maps: { label: '', snippet: '' },
      xhs: { label: '', snippet: '' },
      tiktok: { label: '', snippet: '' },
      instagram: { label: '', snippet: '' },
      facebook: { label: '', snippet: '' },
    },
  };
}

export const App: React.FC = () => {
  const [standaloneInvite, setStandaloneInvite] = useState<DateInvitePayload | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseInviteFromSearch(window.location.search);
  });

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [threads, setThreads] = useState<DateThread[]>(() => loadThreads());
  const [customPlaces, setCustomPlaces] = useState<Place[]>(() => loadCustomPlaces());

  // Location & Map Board state
  const [activeLocation, setActiveLocation] = useState<ActiveLocationContext>({
    label: 'Locating...',
    city: '',
    lat: DEFAULT_MIDPOINT.lat,
    lng: DEFAULT_MIDPOINT.lng,
  });
  const [isLocating, setIsLocating] = useState(false);
  const [cameraNonce, setCameraNonce] = useState(0);
  const [locationSource, setLocationSource] = useState<
    'gps' | 'edge-ip' | 'manual' | 'fallback'
  >('fallback');
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [pinDropMode, setPinDropMode] = useState(false);

  // Couple Date Game state
  const [stageMode, setStageMode] = useState<GameStageMode>('draft');
  const [activeDeck, setActiveDeck] = useState<GameDeckKey>('cozy-15');
  const [deckSeed, setDeckSeed] = useState<number>(() => 104729);
  const [customDealtCards, setCustomDealtCards] = useState<DealtDraftCard[] | null>(null);
  const [isDealingCustom, setIsDealingCustom] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | undefined>(undefined);

  const [turn1, setTurn1] = useState<PlayerDraftTurn | null>(null);
  const [turn2, setTurn2] = useState<PlayerDraftTurn | null>(null);
  const [matchOutcome, setMatchOutcome] = useState<ActiveMatchOutcome | null>(null);
  const [mysteryStops, setMysteryStops] = useState<MysteryTrailStop[]>([]);
  const [activeTwistLabel, setActiveTwistLabel] = useState<string | undefined>(undefined);

  // Polaroid Passport & 3x3 Evergreen Bingo state
  const [memories, setMemories] = useState<PolaroidMemory[]>([]);
  const [stampedBingoIds, setStampedBingoIds] = useState<BingoSquareId[]>(() =>
    loadStampedBingoIds()
  );
  const [polaroidSeed, setPolaroidSeed] = useState<PolaroidDraftSeed | null>(null);

  // Workspace, Room Sync & Modals
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [iosTab, setIosTab] = useState<'game' | 'vault'>('game');
  const [iosSheetState, setIosSheetState] = useState<'peek' | 'half' | 'full'>('half');
  const [iosDrawerOpen, setIosDrawerOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'apps' | 'ai' | 'style'>('ai');
  const [inviteTableOpen, setInviteTableOpen] = useState(false);
  const [dateInvitePlaceId, setDateInvitePlaceId] = useState<string | null>(null);

  const [syncMode, setSyncMode] = useState<SyncMode>(() => getSyncMode());
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomParticipants, setRoomParticipants] = useState<string[]>(['You']);
  const [partnerJoined, setPartnerJoined] = useState(false);
  const [partnerName, setPartnerName] = useState('Maya');

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeRoomId;
  const playParamConsumedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const openSettings = useCallback((tab: 'apps' | 'ai' | 'style' = 'ai') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  // Sync theme, font pairing, and meta theme-color onto <html>
  useEffect(() => {
    const activeTheme = standaloneInvite?.theme || settings.theme;
    const activeFont = standaloneInvite?.fontPairing || settings.fontPairing;
    document.documentElement.setAttribute('data-theme', activeTheme);
    document.documentElement.setAttribute('data-font', activeFont);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_COLORS[activeTheme]);
    }
  }, [settings.theme, settings.fontPairing, standaloneInvite]);

  // Persist local settings, discovered OSM places, and Bingo stamps
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveThreads(threads), [threads]);
  useEffect(() => saveCustomPlaces(customPlaces), [customPlaces]);
  useEffect(() => saveStampedBingoIds(stampedBingoIds), [stampedBingoIds]);

  // Load IndexedDB Polaroid Passport memories on mount
  useEffect(() => {
    let mounted = true;
    loadPolaroidMemories('canon')
      .then((list) => {
        if (mounted) setMemories(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Global Escape key listener for active modals/drawers
  useEffect(() => {
    if (
      !polaroidSeed &&
      !dateInvitePlaceId &&
      !inviteTableOpen &&
      !settingsOpen &&
      !iosDrawerOpen
    ) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (polaroidSeed) setPolaroidSeed(null);
      else if (dateInvitePlaceId) setDateInvitePlaceId(null);
      else if (inviteTableOpen) setInviteTableOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (iosDrawerOpen) setIosDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [polaroidSeed, dateInvitePlaceId, inviteTableOpen, settingsOpen, iosDrawerOpen]);

  // Compute unlocked decks from 3x3 Evergreen Bingo lines
  const unlockedDecks = useMemo<GameDeckKey[]>(() => {
    const base: GameDeckKey[] = ['cozy-15', 'golden-hour', 'custom-ai'];
    const { unlockedDecks: earned } = checkBingoLines(stampedBingoIds);
    return Array.from(new Set([...base, ...earned]));
  }, [stampedBingoIds]);

  const earnBingoTags = useCallback(
    (tags: BingoSquareId[]) => {
      if (tags.length === 0) return;
      setStampedBingoIds((prev) => {
        const beforeLines = checkBingoLines(prev).completedLines;
        const merged = Array.from(new Set([...prev, ...tags]));
        if (merged.length === prev.length) return prev;
        const after = checkBingoLines(merged);
        if (after.completedLines > beforeLines) {
          showToast(
            after.completedLines >= 2
              ? 'Bingo Line Complete! Unlocked Late-Night Sweet Tooth deck.'
              : 'Bingo Line Complete! Unlocked Rainy Sanctuary deck.'
          );
        }
        return merged;
      });
    },
    [showToast]
  );

  // Midpoint & local OSM places near activeLocation
  const activeMidpoint = useMemo(() => {
    const label =
      activeLocation.label && activeLocation.label !== 'Locating...'
        ? activeLocation.label
        : 'Halfway Corner';
    return createMidpointAroundArea(activeLocation.lat, activeLocation.lng, label);
  }, [activeLocation]);

  const localOsmPlaces = useMemo(
    () =>
      customPlaces.filter(
        (p) => haversineDistanceKm(p, activeLocation) <= 25
      ),
    [customPlaces, activeLocation]
  );

  // 5-Card Walkable Draft Hand (bound to real nearby OSM spots or localized midpoint spots)
  const dealtCards = useMemo<DealtDraftCard[]>(() => {
    if (customDealtCards && customDealtCards.length > 0) {
      return customDealtCards;
    }
    return dealLocalDraftHand(
      activeDeck,
      localOsmPlaces,
      activeLocation.label,
      { lat: activeMidpoint.lat, lng: activeMidpoint.lng },
      deckSeed
    );
  }, [
    customDealtCards,
    activeDeck,
    localOsmPlaces,
    activeLocation.label,
    activeMidpoint.lat,
    activeMidpoint.lng,
    deckSeed,
  ]);

  // Convert dealt cards + nearby places into MapCanvas places (hiding spoilers if sealed mystery stops are active)
  const mapPlaces = useMemo<Place[]>(() => {
    const cardPlaces = dealtCards.map(cardToMapPlace);
    const ids = new Set(cardPlaces.map((p) => p.id));
    const extras = localOsmPlaces.filter((p) => !ids.has(p.id));
    return [...cardPlaces, ...extras];
  }, [dealtCards, localOsmPlaces]);

  const activeMapPlaceIds = useMemo<string[]>(() => {
    if (stageMode === 'on-date' && mysteryStops.some((s) => s.sealed)) {
      return [];
    }
    if (matchOutcome) {
      return [matchOutcome.winnerCard.id];
    }
    return dealtCards.map((c) => c.id);
  }, [stageMode, mysteryStops, matchOutcome, dealtCards]);

  // Enamel pawns on the Living Couple Game Board
  const youPawn = useMemo(
    () => ({
      label: 'You',
      lat: activeMidpoint.personA.lat,
      lng: activeMidpoint.personA.lng,
      walkMins: matchOutcome?.winnerCard.walkMinsYou ?? activeMidpoint.walkMins,
    }),
    [activeMidpoint, matchOutcome]
  );

  const partnerPawn = useMemo(
    () => ({
      label: partnerName || 'Maya',
      lat: activeMidpoint.personB.lat,
      lng: activeMidpoint.personB.lng,
      walkMins: matchOutcome?.winnerCard.walkMinsPartner ?? activeMidpoint.walkMins + 1,
    }),
    [activeMidpoint, partnerName, matchOutcome]
  );

  // Dynamic Island live phase indicator
  const gameStatusText = useMemo(() => {
    if (stageMode === 'on-date') {
      const sealedStop = mysteryStops.find((s) => s.sealed);
      if (sealedStop) {
        return `Stop ${sealedStop.stopNumber === 1 ? 'I' : 'II'} Sealed · ${sealedStop.walkMins}m walk`;
      }
      return 'We’re Seated · Scratch Coaster';
    }
    if (matchOutcome) {
      return `It’s a Date · ${matchOutcome.winnerCard.venueName}`;
    }
    if (turn1) {
      return `${partnerName || 'Maya'}’s Turn · Blind Draft`;
    }
    if (stageMode === 'surprise') {
      return 'Sealing a Mystery Trail';
    }
    return undefined;
  }, [stageMode, mysteryStops, matchOutcome, turn1, partnerName]);

  // Location selection & OSM venue refresh
  const applyLocationSelection = useCallback(
    async (
      loc: ActiveLocationContext,
      silent = false,
      source: 'gps' | 'edge-ip' | 'manual' | 'fallback' = 'manual',
      notice: string | null = null
    ) => {
      setActiveLocation(loc);
      setLocationSource(source);
      setLocationNotice(notice);
      setCameraNonce((n) => n + 1);
      setIsLocating(true);
      setCustomDealtCards(null);

      try {
        const nearby = await fetchNearbyDiningPlaces(loc.lat, loc.lng, loc.label);
        if (nearby.length > 0) {
          setCustomPlaces((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            const additions = nearby.filter((p) => !existing.has(p.id));
            return additions.length > 0 ? [...additions, ...prev].slice(0, 60) : prev;
          });

          if (activeRoomIdRef.current) {
            void syncRoomMapState(activeRoomIdRef.current, {
              activeLocation: loc,
              midpoint: createMidpointAroundArea(loc.lat, loc.lng, loc.label),
              places: nearby.slice(0, 8),
            });
          }
        }
        if (!silent) {
          showToast(`Game board moved to ${loc.label}.`);
        }
      } finally {
        setIsLocating(false);
      }
    },
    [showToast]
  );

  // Handle incoming ?code= (OpenRouter), ?play= (Zero-Signup Turn Handoff), and ?table= (Live Room)
  const applyRoomSnapshot = useCallback((snapshot: RoomStateSnapshot) => {
    if (snapshot.places && snapshot.places.length > 0) {
      setCustomPlaces((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const p of snapshot.places) map.set(p.id, p);
        return Array.from(map.values()).slice(0, 60);
      });
    }
    if (snapshot.activeLocation) {
      setActiveLocation(snapshot.activeLocation);
      setCameraNonce((n) => n + 1);
    }
    if (Array.isArray(snapshot.participants) && snapshot.participants.length > 0) {
      setRoomParticipants(snapshot.participants);
      if (snapshot.participants.length > 1) {
        setPartnerJoined(true);
        const other = snapshot.participants.find((n) => n !== 'You');
        if (other) setPartnerName(other);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);

    const oauthCode = params.get('code');
    if (oauthCode) {
      handleOpenRouterCallback(oauthCode)
        .then(({ key }) => {
          setSettings((prev) => ({
            ...prev,
            activeProvider: 'openrouter',
            providerKeys: { ...prev.providerKeys, openrouter: key },
          }));
          showToast('Connected OpenRouter via OAuth PKCE.');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'OpenRouter login failed.');
        })
        .finally(() => {
          const cleanUrl = `${window.location.origin}${window.location.pathname}`;
          window.history.replaceState({}, '', cleanUrl);
        });
      return;
    }

    const playPayload = parsePlayFromSearch(window.location.search);
    if (playPayload) {
      playParamConsumedRef.current = true;
      setActiveDeck(playPayload.deck);
      setDeckSeed(playPayload.seed);
      setCustomDealtCards(null);
      setPartnerJoined(true);
      if (playPayload.turn1?.playerName) {
        setPartnerName(playPayload.turn1.playerName);
      }

      void applyLocationSelection(
        {
          label: playPayload.areaLabel,
          city: playPayload.areaLabel,
          lat: playPayload.lat,
          lng: playPayload.lng,
        },
        true,
        'manual',
        null
      );

      if (playPayload.mode === 'surprise') {
        const stop1: MysteryTrailStop = {
          id: `shared-stop-1-${playPayload.seed}`,
          stopNumber: 1,
          label: 'Mystery Table',
          venueName: playPayload.stop1Name || `${playPayload.areaLabel} Mystery Spot`,
          neighborhood: playPayload.areaLabel,
          address: playPayload.areaLabel,
          lat: playPayload.lat + 0.0018,
          lng: playPayload.lng + 0.0014,
          clueText:
            playPayload.mysteryClue ||
            'Meet near our halfway neighborhood — tap the wax seal to reveal tonight’s table.',
          dressVibe: playPayload.dressVibe || 'Cozy casual',
          walkMins: 9,
          sealed: true,
        };
        const stops: MysteryTrailStop[] = [stop1];
        if (playPayload.stop2Clue) {
          stops.push({
            id: `shared-stop-2-${playPayload.seed}`,
            stopNumber: 2,
            label: 'Secret Encore',
            venueName: `${playPayload.areaLabel} Encore Spot`,
            neighborhood: playPayload.areaLabel,
            address: playPayload.areaLabel,
            lat: playPayload.lat - 0.0019,
            lng: playPayload.lng + 0.0022,
            clueText: playPayload.stop2Clue,
            dressVibe: playPayload.dressVibe || 'Cozy casual',
            walkMins: 11,
            sealed: true,
          });
        }
        setMysteryStops(stops);
        setStageMode('on-date');
        showToast('Wax-sealed Mystery Date opened — tap the seal when you are ready!');
      } else {
        if (playPayload.turn1) {
          setTurn1(playPayload.turn1);
        }
        setStageMode('draft');
        showToast(
          `${playPayload.turn1?.playerName || 'Your partner'} sealed Turn 1 — play Turn 2 to reveal your match!`
        );
      }
      return;
    }

    const tablePayload = parseTableFromSearch(window.location.search);
    if (tablePayload) {
      const roomId = tablePayload.slug;
      setActiveRoomId(roomId);
      setPartnerJoined(true);
      setPartnerName(tablePayload.hostName || 'Partner');
      joinSharedRoom(roomId, 'Guest', applyRoomSnapshot);
      showToast(`Joined live table ${tablePayload.roomCode}.`);
      return () => {
        leaveSharedRoom(roomId);
      };
    }
  }, [showToast, applyRoomSnapshot, applyLocationSelection]);

  // Real auto-location on startup (unless ?invite= or ?play= already positioned the board)
  useEffect(() => {
    if (standaloneInvite || playParamConsumedRef.current) return;
    let mounted = true;
    const initStartupLocation = async () => {
      try {
        const perm = await checkGeolocationPermission();
        if (!mounted) return;
        if (perm === 'granted') {
          const gpsLoc = await detectUserLocation();
          if (mounted && (gpsLoc.source === 'gps' || gpsLoc.source === 'edge-ip')) {
            await applyLocationSelection(
              {
                label: gpsLoc.label,
                city: gpsLoc.city,
                lat: gpsLoc.lat,
                lng: gpsLoc.lng,
              },
              true,
              gpsLoc.source,
              gpsLoc.source === 'edge-ip'
                ? 'Approximate network area — tap Locate Me or drop a pin for exact GPS'
                : null
            );
            return;
          }
        }

        const edgeLoc = await detectEdgeLocation();
        if (mounted && edgeLoc) {
          await applyLocationSelection(
            {
              label: edgeLoc.label,
              city: edgeLoc.city,
              lat: edgeLoc.lat,
              lng: edgeLoc.lng,
            },
            true,
            'edge-ip',
            'Approximate network area — tap Locate Me for exact GPS'
          );
          return;
        }

        if (mounted) {
          await applyLocationSelection(
            {
              label: 'Nakameguro',
              city: 'Tokyo',
              lat: DEFAULT_MIDPOINT.lat,
              lng: DEFAULT_MIDPOINT.lng,
            },
            true,
            'fallback',
            'Search your neighborhood above to deal local date cards'
          );
        }
      } catch {
        // Stay gracefully on fallback area
      }
    };
    void initStartupLocation();
    return () => {
      mounted = false;
    };
  }, []);

  const handleAutoDetectLocation = useCallback(async () => {
    setIsLocating(true);
    try {
      const detected = await detectUserLocation();
      const notice =
        detected.source === 'gps'
          ? null
          : detected.errorReason === 'denied'
            ? 'GPS permission denied — search your area or drop a pin'
            : detected.errorReason === 'timeout'
              ? 'GPS timed out — search your area or try Locate Me again'
              : 'Approximate network area — search or drop a pin for exact location';

      await applyLocationSelection(
        {
          label: detected.label,
          city: detected.city,
          lat: detected.lat,
          lng: detected.lng,
        },
        true,
        detected.source,
        notice
      );
      showToast(
        detected.source === 'gps'
          ? `Centered game board near ${detected.label} via GPS.`
          : `Centered near ${detected.label}.`
      );
    } catch {
      setIsLocating(false);
      showToast('Could not detect GPS. Search your city in the top pill.');
    }
  }, [applyLocationSelection, showToast]);

  const handlePickMapLocation = useCallback(
    async (lat: number, lng: number) => {
      setPinDropMode(false);
      setIsLocating(true);
      try {
        const rev = await reverseGeocode(lat, lng);
        const label = rev?.label || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
        const city = rev?.city || label;
        await applyLocationSelection({ label, city, lat, lng }, true, 'manual', null);
        showToast(`Board pinned to ${label}.`);
      } finally {
        setIsLocating(false);
      }
    },
    [applyLocationSelection, showToast]
  );

  // Game Table Handlers
  const handleSelectDeck = (deck: GameDeckKey) => {
    setActiveDeck(deck);
    setCustomDealtCards(null);
    setTurn1(null);
    setTurn2(null);
    setMatchOutcome(null);
    setStageMode('draft');
    if (!unlockedDecks.includes(deck)) {
      showToast(`Previewing ${GAME_DECK_META[deck].title} (${GAME_DECK_META[deck].badge} to unlock in Vault).`);
    }
  };

  const handleRedealHand = () => {
    setDeckSeed((s) => s + 97);
    setCustomDealtCards(null);
    setTurn1(null);
    setTurn2(null);
    setMatchOutcome(null);
    setStageMode('draft');
    showToast('Dealt 5 fresh local date tickets.');
  };

  const handleDealCustomDeck = async (deckMood: string, twistMood: string) => {
    setIsDealingCustom(true);
    try {
      const res = await dealCustomGameDeck({
        deckMood,
        twistMood,
        areaLabel: activeLocation.label,
        midpoint: { lat: activeMidpoint.lat, lng: activeMidpoint.lng },
        places: localOsmPlaces,
        settings,
      });
      setActiveDeck('custom-ai');
      setCustomDealtCards(res.cards);
      setTurn1(null);
      setTurn2(null);
      setMatchOutcome(null);
      showToast(
        res.source === 'gemini'
          ? `Pocket Game Master dealt 5 custom ${deckMood} cards via AI.`
          : `Dealt 5 curated ${deckMood} cards around ${activeLocation.label}.`
      );
    } finally {
      setIsDealingCustom(false);
    }
  };

  const handleCompleteTurn1 = (t1: PlayerDraftTurn) => {
    setTurn1(t1);
    setTurn2(null);
    setMatchOutcome(null);
  };

  const handleCompleteTurn2 = (t2: PlayerDraftTurn, outcome: ActiveMatchOutcome) => {
    setTurn2(t2);
    setMatchOutcome(outcome);
    setActiveTwistLabel(outcome.activeTwist.label);
    setSelectedCardId(outcome.winnerCard.id);
    setCameraNonce((n) => n + 1);
    earnBingoTags([
      'halfway-match',
      ...(outcome.winnerCard.budgetLabel === '$' ? (['under-15'] as BingoSquareId[]) : []),
      ...(outcome.activeTwist.bingoTag ? [outcome.activeTwist.bingoTag] : []),
    ]);
    showToast(
      outcome.matchType === 'jinx'
        ? `Instant Jinx! It’s a date at ${outcome.winnerCard.venueName}.`
        : `Matched ${outcome.winnerCard.venueName} + ${outcome.activeTwist.label}!`
    );
  };

  const handleGachaMatch = (outcome: ActiveMatchOutcome) => {
    setMatchOutcome(outcome);
    setActiveTwistLabel(outcome.activeTwist.label);
    setSelectedCardId(outcome.winnerCard.id);
    setCameraNonce((n) => n + 1);
    earnBingoTags([
      'halfway-match',
      ...(outcome.activeTwist.bingoTag ? [outcome.activeTwist.bingoTag] : []),
    ]);
    showToast(`Capsule popped: ${outcome.winnerCard.venueName}!`);
  };

  const handleSealMysteryTrail = (stops: MysteryTrailStop[], twistLabel: string) => {
    setMysteryStops(stops);
    setActiveTwistLabel(twistLabel);
    setStageMode('on-date');
    setCameraNonce((n) => n + 1);
    earnBingoTags(['mystery-seal']);
    showToast(`Sealed ${stops.length}-stop Mystery Trail onto the map.`);
  };

  const handleUnsealMysteryStop = (stopId: string) => {
    setMysteryStops((prev) =>
      prev.map((s) => (s.id === stopId ? { ...s, sealed: false } : s))
    );
    setCameraNonce((n) => n + 1);
    earnBingoTags(['mystery-seal']);
    showToast('Wax seal broken — destination & walking route unlocked!');
  };

  const handleStartOnDateFromMatch = (outcome: ActiveMatchOutcome) => {
    const c = outcome.winnerCard;
    const stop: MysteryTrailStop = {
      id: `date-stop-${c.id}`,
      stopNumber: 1,
      label: 'Tonight’s Table',
      venueName: c.venueName,
      neighborhood: c.neighborhood,
      address: c.address,
      lat: c.lat,
      lng: c.lng,
      clueText: c.clue,
      dressVibe: c.dressVibe,
      walkMins: c.walkMinsYou,
      sealed: false,
      placeId: c.placeId,
    };
    setMysteryStops([stop]);
    setActiveTwistLabel(outcome.activeTwist.label);
    setStageMode('on-date');
    setCameraNonce((n) => n + 1);
    showToast('On-Date Pocket Mode ready — scratch a Table Spark Coaster!');
  };

  // Polaroid Passport Handlers
  const handleSaveMemory = async (memory: PolaroidMemory) => {
    await savePolaroidMemory(memory);
    const refreshed = await loadPolaroidMemories('canon');
    setMemories(refreshed);
    if (memory.bingoTags.length > 0) {
      earnBingoTags(memory.bingoTags);
    }
    showToast(`Polaroid stamped for ${memory.venueName} and pinned to your 3D Atlas!`);
  };

  const handleDeleteMemory = async (memoryId: string) => {
    await deletePolaroidMemory(memoryId);
    const refreshed = await loadPolaroidMemories('canon');
    setMemories(refreshed);
    showToast('Removed Polaroid stamp from album.');
  };

  const handleOpenMemory = (mem: PolaroidMemory) => {
    setActiveLocation({
      label: mem.neighborhood,
      city: mem.city,
      lat: mem.lat,
      lng: mem.lng,
    });
    setCameraNonce((n) => n + 1);
    setPolaroidSeed({
      id: mem.id,
      venueName: mem.venueName,
      neighborhood: mem.neighborhood,
      city: mem.city,
      lat: mem.lat,
      lng: mem.lng,
      deck: mem.deck,
      plotTwist: mem.plotTwist,
      walkMinsYou: mem.walkMinsYou,
      walkMinsPartner: mem.walkMinsPartner,
      suggestedBingoTags: mem.bingoTags,
      existingMemory: mem,
    });
  };

  const handleToggleBingoSquare = (id: BingoSquareId) => {
    setStampedBingoIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      const next = [...prev, id];
      const before = checkBingoLines(prev).completedLines;
      const after = checkBingoLines(next).completedLines;
      if (after > before) {
        showToast(
          after >= 2
            ? 'Bingo Line Complete! Unlocked Late-Night Sweet Tooth deck.'
            : 'Bingo Line Complete! Unlocked Rainy Sanctuary deck.'
        );
      }
      return next;
    });
  };

  // Shared Table Live Room
  const primaryThread: DateThread = threads[0] || {
    id: 'thread-game',
    title: `${activeLocation.label} Date Night`,
    subtitle: GAME_DECK_META[activeDeck].title,
    updatedAt: 'Now',
    messages: [],
    activePlaceIds: activeMapPlaceIds,
    roomCode: 'YNM-482',
    roomSlug: 'table-live',
    midpoint: activeMidpoint,
  };

  const handleStartLiveRoom = useCallback(async () => {
    const created = await createSharedRoom(
      primaryThread,
      mapPlaces.slice(0, 8),
      activeLocation,
      'You'
    );
    setActiveRoomId(created.roomId);
    setSyncMode(created.syncMode);
    setRoomParticipants(['You']);
    joinSharedRoom(created.roomId, 'You', applyRoomSnapshot);
  }, [primaryThread, mapPlaces, activeLocation, applyRoomSnapshot]);

  const handleSimulatePartnerJoin = () => {
    setInviteTableOpen(false);
    setPartnerJoined(true);
    showToast(`${partnerName} joined your game table! Lock Turn 1 or spin a capsule.`);
  };

  // Standalone ?invite=... keepsake view
  if (standaloneInvite) {
    return (
      <StandaloneInviteView
        invite={standaloneInvite}
        onOpenFullApp={() => {
          setStandaloneInvite(null);
          if (typeof window !== 'undefined') {
            window.history.replaceState(
              {},
              '',
              `${window.location.origin}${window.location.pathname}`
            );
          }
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <main className="workspace">
        {viewMode === 'desktop' ? (
          <section className="desktop-shell" aria-label="Couple Date Game Workspace">
            {/* Left Rail: Couple Vault (Play | Bingo 3x3 | Album) + Settings Dock */}
            <HistorySidebar
              activeDeck={activeDeck}
              unlockedDecks={unlockedDecks}
              stampedBingoIds={stampedBingoIds}
              memories={memories}
              activeProvider={settings.activeProvider}
              partnerName={partnerName}
              onSelectDeck={handleSelectDeck}
              onNewRound={handleRedealHand}
              onToggleBingoSquare={handleToggleBingoSquare}
              onSelectMemory={handleOpenMemory}
              onOpenNewPolaroid={() => {
                const target = matchOutcome?.winnerCard || dealtCards[0];
                setPolaroidSeed({
                  venueName: target?.venueName || `${activeLocation.label} Date Night`,
                  neighborhood: target?.neighborhood || activeLocation.label,
                  city: target?.city || activeLocation.city || activeLocation.label,
                  lat: target?.lat ?? activeMidpoint.lat,
                  lng: target?.lng ?? activeMidpoint.lng,
                  deck: activeDeck,
                  plotTwist: activeTwistLabel || matchOutcome?.activeTwist.label,
                  walkMinsYou: target?.walkMinsYou ?? 9,
                  walkMinsPartner: target?.walkMinsPartner ?? 10,
                  suggestedBingoTags: ['halfway-match'],
                });
              }}
              onOpenInviteTable={() => setInviteTableOpen(true)}
              onOpenSettings={() => openSettings('ai')}
            />

            {/* Center Stage: Living Couple Game Board (3D Map + Pawns + Frosted Clouds + Polaroids) */}
            <section className="pane pane-map" aria-label="Living Couple Game Board">
              <DynamicIsland
                areaLabel={activeLocation.label}
                theme={settings.theme}
                fontPairing={settings.fontPairing}
                viewMode={viewMode}
                liveTrace={null}
                isLocating={isLocating}
                locationSource={locationSource}
                locationNotice={locationNotice}
                pinDropMode={pinDropMode}
                partnerJoined={partnerJoined}
                partnerName={partnerName}
                gameStatusText={gameStatusText}
                onSelectLocation={(loc) => void applyLocationSelection(loc, false, 'manual', null)}
                onAutoDetectLocation={() => void handleAutoDetectLocation()}
                onTogglePinDrop={() => setPinDropMode((v) => !v)}
                onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
                onFontChange={(fontPairing) => setSettings((prev) => ({ ...prev, fontPairing }))}
                onViewModeChange={setViewMode}
              />

              <MapCanvas
                places={mapPlaces}
                activePlaceIds={activeMapPlaceIds}
                selectedPlaceId={selectedCardId}
                midpoint={activeMidpoint}
                theme={settings.theme}
                savedOnly={false}
                cameraNonce={cameraNonce}
                isLocating={isLocating}
                pinDropMode={pinDropMode}
                mysteryStops={mysteryStops}
                polaroidMemories={memories}
                youPawn={youPawn}
                partnerPawn={partnerPawn}
                onLocateMe={() => void handleAutoDetectLocation()}
                onPickMapLocation={(lat, lng) => void handlePickMapLocation(lat, lng)}
                onCancelPinDrop={() => setPinDropMode(false)}
                onToggleSavedOnly={() => setStageMode('on-date')}
                onSelectPlace={(pid) => {
                  setSelectedCardId(pid);
                }}
                onSelectMysteryStop={() => {
                  setStageMode('on-date');
                  showToast('Tap the wax seal in the On-Date pocket to reveal this stop!');
                }}
                onSelectMemory={(memId) => {
                  const found = memories.find((m) => m.id === memId);
                  if (found) handleOpenMemory(found);
                }}
              />
            </section>

            {/* Right Stage: Stitched Linen Game Table (Replaces Chatbot) */}
            <GameTablePane
              stageMode={stageMode}
              activeDeck={activeDeck}
              unlockedDecks={unlockedDecks}
              dealtCards={dealtCards}
              deckSeed={deckSeed}
              areaLabel={activeLocation.label}
              midpoint={{ lat: activeMidpoint.lat, lng: activeMidpoint.lng }}
              partnerName={partnerName}
              partnerJoined={partnerJoined}
              activeProvider={settings.activeProvider}
              theme={settings.theme}
              fontPairing={settings.fontPairing}
              places={mapPlaces}
              turn1={turn1}
              turn2={turn2}
              matchOutcome={matchOutcome}
              mysteryStops={mysteryStops}
              activeTwistLabel={activeTwistLabel}
              isDealingCustom={isDealingCustom}
              onStageModeChange={setStageMode}
              onSelectDeck={handleSelectDeck}
              onRedealHand={handleRedealHand}
              onDealCustomDeck={handleDealCustomDeck}
              onCompleteTurn1={handleCompleteTurn1}
              onCompleteTurn2={handleCompleteTurn2}
              onGachaMatch={handleGachaMatch}
              onResetDraft={() => {
                setTurn1(null);
                setTurn2(null);
                setMatchOutcome(null);
                setDeckSeed((s) => s + 31);
              }}
              onSealMysteryTrail={handleSealMysteryTrail}
              onUnsealMysteryStop={handleUnsealMysteryStop}
              onStartOnDateFromMatch={handleStartOnDateFromMatch}
              onFocusCardOnMap={(card) => {
                setSelectedCardId(card.id);
              }}
              onOpenPolaroidFromMatch={(
                venueName,
                neighborhood,
                city,
                lat,
                lng,
                plotTwist,
                walkMinsYou,
                walkMinsPartner,
                bingoTags
              ) =>
                setPolaroidSeed({
                  venueName,
                  neighborhood,
                  city,
                  lat,
                  lng,
                  deck: activeDeck,
                  plotTwist,
                  walkMinsYou,
                  walkMinsPartner,
                  suggestedBingoTags: bingoTags,
                })
              }
              onOpenInviteTable={() => setInviteTableOpen(true)}
              onOpenDateInviteForPlace={(pid) =>
                setDateInvitePlaceId(pid || mapPlaces[0]?.id || null)
              }
              onOpenAiSettings={() => openSettings('ai')}
              onEarnBingoTag={(tag) => earnBingoTags([tag])}
              onToast={showToast}
            />
          </section>
        ) : (
          /* iOS Mobile Preview Frame (On-Date Pocket Companion Ergonomics) */
          <section className="mobile-stage" aria-label="iOS Mobile Preview">
            <div className="iphone-frame">
              <div className="ios-screen">
                <div className="ios-status">
                  <span className="tabular">9:41</span>
                  <span className="tabular">5G · 100%</span>
                </div>

                <DynamicIsland
                  areaLabel={activeLocation.label}
                  theme={settings.theme}
                  fontPairing={settings.fontPairing}
                  viewMode={viewMode}
                  liveTrace={null}
                  isLocating={isLocating}
                  locationSource={locationSource}
                  locationNotice={locationNotice}
                  pinDropMode={pinDropMode}
                  partnerJoined={partnerJoined}
                  partnerName={partnerName}
                  gameStatusText={gameStatusText}
                  isIos={true}
                  onSelectLocation={(loc) =>
                    void applyLocationSelection(loc, false, 'manual', null)
                  }
                  onAutoDetectLocation={() => void handleAutoDetectLocation()}
                  onTogglePinDrop={() => setPinDropMode((v) => !v)}
                  onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
                  onFontChange={(fontPairing) => setSettings((prev) => ({ ...prev, fontPairing }))}
                  onViewModeChange={setViewMode}
                />

                <div className="ios-side-triggers">
                  <button
                    type="button"
                    className="ios-round-btn"
                    onClick={() => setIosDrawerOpen(true)}
                    aria-label="Open Couple Vault Drawer"
                  >
                    <Menu size={17} strokeWidth={1.9} />
                  </button>
                  <button
                    type="button"
                    className={`ios-round-btn${stageMode === 'on-date' ? ' is-active' : ''}`}
                    style={
                      stageMode === 'on-date'
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : undefined
                    }
                    onClick={() => {
                      setStageMode('on-date');
                      setIosTab('game');
                      if (iosSheetState === 'peek') setIosSheetState('half');
                    }}
                    aria-label="Open On-Date Pocket Mode"
                  >
                    <Sparkles size={16} strokeWidth={1.9} />
                  </button>
                </div>

                <MapCanvas
                  places={mapPlaces}
                  activePlaceIds={activeMapPlaceIds}
                  selectedPlaceId={selectedCardId}
                  midpoint={activeMidpoint}
                  theme={settings.theme}
                  savedOnly={false}
                  compactIos={true}
                  cameraNonce={cameraNonce}
                  isLocating={isLocating}
                  pinDropMode={pinDropMode}
                  mysteryStops={mysteryStops}
                  polaroidMemories={memories}
                  youPawn={youPawn}
                  partnerPawn={partnerPawn}
                  onLocateMe={() => void handleAutoDetectLocation()}
                  onPickMapLocation={(lat, lng) => void handlePickMapLocation(lat, lng)}
                  onCancelPinDrop={() => setPinDropMode(false)}
                  onToggleSavedOnly={() => setStageMode('on-date')}
                  onSelectPlace={(pid) => setSelectedCardId(pid)}
                  onSelectMysteryStop={() => {
                    setStageMode('on-date');
                    setIosTab('game');
                    setIosSheetState('half');
                  }}
                  onSelectMemory={(memId) => {
                    const found = memories.find((m) => m.id === memId);
                    if (found) handleOpenMemory(found);
                  }}
                />

                {iosDrawerOpen && (
                  <>
                    <div
                      className="ios-drawer-scrim"
                      onClick={() => setIosDrawerOpen(false)}
                    />
                    <aside className="ios-drawer" aria-label="iOS Couple Vault Drawer">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div className="brand-lockup">
                          <div className="brand-medallion" style={{ width: 32, height: 32 }}>
                            <img
                              src="/images/brand-emblem.png"
                              alt="You and Me emblem"
                              width={32}
                              height={32}
                              className="brand-emblem-img"
                            />
                          </div>
                          <span className="brand-wordmark" style={{ fontSize: 20 }}>
                            You &amp; Me
                          </span>
                        </div>
                        <button
                          type="button"
                          className="icon-close-btn"
                          onClick={() => setIosDrawerOpen(false)}
                          aria-label="Close drawer"
                        >
                          <X size={16} strokeWidth={1.85} />
                        </button>
                      </div>

                      <div className="bingo-meta-pill">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Award size={14} strokeWidth={2} />
                          <span>{memories.length} Dates Made</span>
                        </span>
                        <span className="tabular">{stampedBingoIds.length}/9 Bingo</span>
                      </div>

                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          handleRedealHand();
                          setIosDrawerOpen(false);
                        }}
                      >
                        Deal Fresh 5 Cards
                      </button>

                      <button
                        type="button"
                        className="btn-soft"
                        onClick={() => {
                          setIosDrawerOpen(false);
                          const target = matchOutcome?.winnerCard || dealtCards[0];
                          setPolaroidSeed({
                            venueName: target?.venueName || `${activeLocation.label} Date Night`,
                            neighborhood: target?.neighborhood || activeLocation.label,
                            city: target?.city || activeLocation.label,
                            lat: target?.lat ?? activeMidpoint.lat,
                            lng: target?.lng ?? activeMidpoint.lng,
                            deck: activeDeck,
                            plotTwist: activeTwistLabel,
                            suggestedBingoTags: ['halfway-match'],
                          });
                        }}
                      >
                        <Camera size={15} strokeWidth={2} />
                        <span>Stamp Polaroid</span>
                      </button>

                      <button
                        type="button"
                        className="settings-dock-btn"
                        style={{ marginTop: 'auto' }}
                        onClick={() => {
                          setIosDrawerOpen(false);
                          openSettings('ai');
                        }}
                      >
                        <span className="settings-dock-left">
                          <span className="live-dot" aria-hidden="true" />
                          <span>Settings</span>
                        </span>
                        <SlidersHorizontal size={15} strokeWidth={1.9} />
                      </button>
                    </aside>
                  </>
                )}

                <section
                  className={`ios-sheet${iosSheetState === 'peek' ? ' is-peek' : iosSheetState === 'full' ? ' is-full' : ''}`}
                  aria-label="Mobile Couple Game Pocket"
                >
                  <button
                    type="button"
                    className="ios-grabber-btn"
                    onClick={() =>
                      setIosSheetState((s) =>
                        s === 'half' ? 'full' : s === 'full' ? 'peek' : 'half'
                      )
                    }
                    aria-label="Resize bottom sheet"
                  >
                    <span className="ios-grabber" />
                  </button>

                  <div className="ios-sheet-nav">
                    <div className="segmented">
                      <button
                        type="button"
                        className={`seg-btn${iosTab === 'game' ? ' is-active' : ''}`}
                        style={{ height: 28, fontSize: 13 }}
                        onClick={() => {
                          setIosTab('game');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Game Table
                      </button>
                      <button
                        type="button"
                        className={`seg-btn${iosTab === 'vault' ? ' is-active' : ''}`}
                        style={{ height: 28, fontSize: 13 }}
                        onClick={() => {
                          setIosTab('vault');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Bingo &amp; Album
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                      onClick={() =>
                        setIosSheetState((s) => (s === 'full' ? 'half' : 'full'))
                      }
                    >
                      {iosSheetState === 'full' ? 'Collapse' : 'Expand'}
                    </button>
                  </div>

                  <div className="ios-sheet-body">
                    {iosTab === 'game' ? (
                      <GameTablePane
                        stageMode={stageMode}
                        activeDeck={activeDeck}
                        unlockedDecks={unlockedDecks}
                        dealtCards={dealtCards}
                        deckSeed={deckSeed}
                        areaLabel={activeLocation.label}
                        midpoint={{ lat: activeMidpoint.lat, lng: activeMidpoint.lng }}
                        partnerName={partnerName}
                        partnerJoined={partnerJoined}
                        activeProvider={settings.activeProvider}
                        theme={settings.theme}
                        fontPairing={settings.fontPairing}
                        places={mapPlaces}
                        turn1={turn1}
                        turn2={turn2}
                        matchOutcome={matchOutcome}
                        mysteryStops={mysteryStops}
                        activeTwistLabel={activeTwistLabel}
                        isDealingCustom={isDealingCustom}
                        compactIos={true}
                        onStageModeChange={setStageMode}
                        onSelectDeck={handleSelectDeck}
                        onRedealHand={handleRedealHand}
                        onDealCustomDeck={handleDealCustomDeck}
                        onCompleteTurn1={handleCompleteTurn1}
                        onCompleteTurn2={handleCompleteTurn2}
                        onGachaMatch={handleGachaMatch}
                        onResetDraft={() => {
                          setTurn1(null);
                          setTurn2(null);
                          setMatchOutcome(null);
                        }}
                        onSealMysteryTrail={handleSealMysteryTrail}
                        onUnsealMysteryStop={handleUnsealMysteryStop}
                        onStartOnDateFromMatch={handleStartOnDateFromMatch}
                        onFocusCardOnMap={(card) => setSelectedCardId(card.id)}
                        onOpenPolaroidFromMatch={(
                          venueName,
                          neighborhood,
                          city,
                          lat,
                          lng,
                          plotTwist,
                          walkMinsYou,
                          walkMinsPartner,
                          bingoTags
                        ) =>
                          setPolaroidSeed({
                            venueName,
                            neighborhood,
                            city,
                            lat,
                            lng,
                            deck: activeDeck,
                            plotTwist,
                            walkMinsYou,
                            walkMinsPartner,
                            suggestedBingoTags: bingoTags,
                          })
                        }
                        onOpenInviteTable={() => setInviteTableOpen(true)}
                        onOpenDateInviteForPlace={(pid) =>
                          setDateInvitePlaceId(pid || mapPlaces[0]?.id || null)
                        }
                        onOpenAiSettings={() => openSettings('ai')}
                        onEarnBingoTag={(tag) => earnBingoTags([tag])}
                        onToast={showToast}
                      />
                    ) : (
                      <div style={{ padding: '12px 14px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div className="bingo-grid-3x3">
                          {BINGO_BOARD_SQUARES.map((sq) => {
                            const stamped = stampedBingoIds.includes(sq.id);
                            return (
                              <button
                                key={sq.id}
                                type="button"
                                className={`bingo-square${stamped ? ' is-stamped' : ''}`}
                                onClick={() => handleToggleBingoSquare(sq.id)}
                              >
                                <span className="bingo-square-title">{sq.title}</span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            const target = matchOutcome?.winnerCard || dealtCards[0];
                            setPolaroidSeed({
                              venueName: target?.venueName || `${activeLocation.label} Date`,
                              neighborhood: target?.neighborhood || activeLocation.label,
                              city: target?.city || activeLocation.label,
                              lat: target?.lat ?? activeMidpoint.lat,
                              lng: target?.lng ?? activeMidpoint.lng,
                              deck: activeDeck,
                              plotTwist: activeTwistLabel,
                              suggestedBingoTags: ['halfway-match'],
                            });
                          }}
                        >
                          <Camera size={15} strokeWidth={2} />
                          <span>Stamp New Polaroid ({memories.length})</span>
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <div className="ios-home-bar" aria-hidden="true" />
              </div>
            </div>
          </section>
        )}
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          initialTab={settingsTab}
          onUpdateSettings={setSettings}
          onSyncModeChange={() => setSyncMode(getSyncMode())}
          onToast={showToast}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {inviteTableOpen && (
        <InviteTableModal
          thread={primaryThread}
          allowGuestAiPrompts={settings.allowGuestAiPrompts}
          syncMode={syncMode}
          roomActive={Boolean(activeRoomId)}
          participants={roomParticipants}
          onToggleAllowGuestAi={(allow) =>
            setSettings((prev) => ({ ...prev, allowGuestAiPrompts: allow }))
          }
          onStartLiveRoom={() => void handleStartLiveRoom()}
          onOpenSyncSettings={() => {
            setInviteTableOpen(false);
            openSettings('ai');
          }}
          onSimulatePartnerJoin={handleSimulatePartnerJoin}
          onCopySuccess={showToast}
          onClose={() => setInviteTableOpen(false)}
        />
      )}

      {dateInvitePlaceId && (
        <DateInviteModal
          places={mapPlaces}
          initialPlaceId={dateInvitePlaceId}
          theme={settings.theme}
          fontPairing={settings.fontPairing}
          onAcceptRsvp={(_, dateLabel) => {
            earnBingoTags(['mystery-seal']);
            showToast(`Invite accepted for ${dateLabel}.`);
          }}
          onRescheduleRsvp={() => showToast('Marked to suggest another time.')}
          onToast={showToast}
          onClose={() => setDateInvitePlaceId(null)}
        />
      )}

      {polaroidSeed && (
        <PolaroidPassportModal
          seed={polaroidSeed}
          existingMemories={memories}
          partnerName={partnerName}
          theme={settings.theme}
          onSaveMemory={handleSaveMemory}
          onDeleteMemory={handleDeleteMemory}
          onToast={showToast}
          onClose={() => setPolaroidSeed(null)}
        />
      )}

      {toastMsg && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
