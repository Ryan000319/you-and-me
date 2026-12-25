import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, SlidersHorizontal, X, Camera, Plus, Trash2 } from 'lucide-react';
import { dealLocalDraftHand } from './data/gameDecks';
import { DEFAULT_MIDPOINT } from './data/seedData';
import type { ActiveLocationContext } from './services/aiService';
import { handleOpenRouterCallback } from './services/aiService';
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
  loadCustomPlaces,
  loadSettings,
  saveCustomPlaces,
  saveSettings,
} from './services/storage';
import type {
  AppSettings,
  DateInvitePayload,
  DealtDraftCard,
  GameDeckKey,
  Place,
  PlayerDraftTurn,
  PolaroidMemory,
  ThemeKey,
} from './types';
import { parseInviteFromSearch, parsePlayFromSearch } from './utils/inviteUrl';
import { DynamicIsland } from './components/DynamicIsland';
import { HistorySidebar, type SavedDatePlan } from './components/HistorySidebar';
import { MapCanvas } from './components/MapCanvas';
import { GameTablePane, type VibeFilterKey } from './components/GameTablePane';
import {
  PolaroidPassportModal,
  type PolaroidDraftSeed,
} from './components/PolaroidPassportModal';
import { SettingsModal } from './components/SettingsModal';
import { DateInviteModal } from './components/DateInviteModal';
import { StandaloneInviteView } from './components/StandaloneInviteView';

const THEME_COLORS: Record<ThemeKey, string> = {
  patisserie: '#FFF7F5',
  peach: '#FFF8F0',
  lavender: '#251D36',
};

const PLANS_STORAGE_KEY = 'you_and_me.v1.saved_plans';

function loadSavedPlans(): SavedDatePlan[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedDatePlan[]) : [];
  } catch {
    return [];
  }
}

function saveSavedPlans(plans: SavedDatePlan[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(plans.slice(0, 20)));
  } catch {
    // Ignore private-mode storage errors
  }
}

function vibeToDeck(vibe: VibeFilterKey): GameDeckKey {
  if (vibe === 'cafe') return 'cozy-15';
  if (vibe === 'dinner') return 'rainy-sanctuary';
  if (vibe === 'walk') return 'golden-hour';
  return 'custom-ai';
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
    image: card.image || card.aerialImage || buildEsriAerialTileUrl(card.lat, card.lng, 16),
    website: card.website,
    wikimediaCommons: card.wikimediaCommons,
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

function planToMapPlace(plan: SavedDatePlan): Place {
  return {
    id: plan.placeId || plan.id,
    name: plan.venueName,
    neighborhood: plan.neighborhood,
    city: plan.city,
    address: plan.address,
    lat: plan.lat,
    lng: plan.lng,
    rating: 4.9,
    reviewCount: 0,
    priceLevel: '$$',
    walkMins: plan.walkMins,
    openUntil: '22:30',
    category: 'bistro',
    image: plan.image || buildEsriAerialTileUrl(plan.lat, plan.lng, 16),
    website: plan.website,
    wikimediaCommons: plan.wikimediaCommons,
    quote: plan.dateIdea,
    specialties: [],
    vibeTags: [],
    matchScore: 98,
    consensusCount: 2,
    saved: true,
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
  const [customPlaces, setCustomPlaces] = useState<Place[]>(() => loadCustomPlaces());

  // Location & Calm Map State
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

  // Simple Date Picker State
  const [vibeFilter, setVibeFilter] = useState<VibeFilterKey>('all');
  const [deckSeed, setDeckSeed] = useState<number>(104729);
  const [focusedPlaceId, setFocusedPlaceId] = useState<string | undefined>(undefined);
  const [plans, setPlans] = useState<SavedDatePlan[]>(() => loadSavedPlans());
  const [chosenPlan, setChosenPlan] = useState<SavedDatePlan | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [incomingPartnerTurn, setIncomingPartnerTurn] = useState<PlayerDraftTurn | null>(null);
  const [incomingPartnerCards, setIncomingPartnerCards] = useState<DealtDraftCard[] | null>(null);

  // Polaroid Memories (IndexedDB)
  const [memories, setMemories] = useState<PolaroidMemory[]>([]);
  const [polaroidSeed, setPolaroidSeed] = useState<PolaroidDraftSeed | null>(null);

  // Modals & Viewport
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [iosTab, setIosTab] = useState<'pick' | 'saved'>('pick');
  const [iosSheetState, setIosSheetState] = useState<'peek' | 'half' | 'full'>('half');
  const [iosDrawerOpen, setIosDrawerOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [invitePlan, setInvitePlan] = useState<SavedDatePlan | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const playParamConsumedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Sync theme, font pairing, and meta theme-color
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

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveCustomPlaces(customPlaces), [customPlaces]);
  useEffect(() => saveSavedPlans(plans), [plans]);

  // Load saved Polaroids from IndexedDB
  useEffect(() => {
    let mounted = true;
    loadPolaroidMemories('newest')
      .then((list) => {
        if (mounted) setMemories(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Escape key closes custom drawers
  useEffect(() => {
    if (!iosDrawerOpen && !mobileDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mobileDrawerOpen) setMobileDrawerOpen(false);
      else if (iosDrawerOpen) setIosDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [iosDrawerOpen, mobileDrawerOpen]);

  const activeMidpoint = useMemo(() => {
    const label =
      activeLocation.label && activeLocation.label !== 'Locating...'
        ? activeLocation.label
        : 'Nearby';
    return createMidpointAroundArea(activeLocation.lat, activeLocation.lng, label);
  }, [activeLocation]);

  const localOsmPlaces = useMemo(
    () =>
      customPlaces.filter((p) => haversineDistanceKm(p, activeLocation) <= 25),
    [customPlaces, activeLocation]
  );

  // Deal 5 clean local spot cards for the selected vibe (or use exact snapshot from partner ?play= link)
  const dealtCards = useMemo<DealtDraftCard[]>(() => {
    if (incomingPartnerCards && incomingPartnerCards.length > 0) {
      return incomingPartnerCards;
    }

    const filteredPlaces =
      vibeFilter === 'cafe'
        ? localOsmPlaces.filter((p) =>
            ['matcha', 'brunch', 'dessert'].includes(p.category)
          )
        : vibeFilter === 'dinner'
          ? localOsmPlaces.filter((p) =>
              ['ramen', 'pasta', 'bistro', 'fusion'].includes(p.category)
            )
          : vibeFilter === 'walk'
            ? localOsmPlaces.filter((p) =>
                ['dessert', 'matcha', 'rooftop', 'brunch'].includes(p.category)
              )
            : localOsmPlaces;

    const pool = filteredPlaces.length >= 3 ? filteredPlaces : localOsmPlaces;
    return dealLocalDraftHand(
      vibeToDeck(vibeFilter),
      pool,
      activeLocation.label,
      { lat: activeMidpoint.lat, lng: activeMidpoint.lng },
      deckSeed
    );
  }, [
    incomingPartnerCards,
    vibeFilter,
    localOsmPlaces,
    activeLocation.label,
    activeMidpoint.lat,
    activeMidpoint.lng,
    deckSeed,
  ]);

  // Clean Map Places (dealt spot cards + saved plans with saved flag)
  const mapPlaces = useMemo<Place[]>(() => {
    const savedNames = new Set(plans.map((p) => p.venueName.toLowerCase()));
    const cardPlaces = dealtCards.map((c) => ({
      ...cardToMapPlace(c),
      saved: savedNames.has(c.venueName.toLowerCase()),
    }));
    const existingIds = new Set(cardPlaces.map((p) => p.id));
    const planPlaces = plans
      .map(planToMapPlace)
      .filter((p) => !existingIds.has(p.id));
    return [...planPlaces, ...cardPlaces];
  }, [dealtCards, plans]);

  const activeMapPlaceIds = useMemo<string[]>(() => {
    if (savedOnly) {
      return plans.map((p) => p.placeId || p.id);
    }
    if (chosenPlan) {
      return [chosenPlan.placeId || chosenPlan.id];
    }
    return dealtCards.map((c) => c.id);
  }, [savedOnly, plans, chosenPlan, dealtCards]);

  const handleToggleSavedOnly = useCallback(() => {
    if (!savedOnly && plans.length === 0) {
      showToast('No saved plans yet — tap Pick This Spot first!');
      return;
    }
    setSavedOnly((prev) => {
      const next = !prev;
      showToast(next ? 'Showing your saved date plans on the map.' : 'Showing nearby date spots.');
      return next;
    });
  }, [savedOnly, plans.length, showToast]);

  // Switch map area & load real nearby OSM venues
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
      try {
        const nearby = await fetchNearbyDiningPlaces(loc.lat, loc.lng, loc.label);
        if (nearby.length > 0) {
          setCustomPlaces((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            const additions = nearby.filter((p) => !existing.has(p.id));
            return additions.length > 0 ? [...additions, ...prev].slice(0, 60) : prev;
          });
        }
        if (!silent) {
          showToast(`Showing date spots near ${loc.label}.`);
        }
      } finally {
        setIsLocating(false);
      }
    },
    [showToast]
  );

  // Handle ?code= (OpenRouter callback) and ?play= (2-Player Vote link)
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
          showToast('Connected OpenRouter.');
        })
        .catch(() => {})
        .finally(() => {
          const cleanUrl = `${window.location.origin}${window.location.pathname}`;
          window.history.replaceState({}, '', cleanUrl);
        });
      return;
    }

    const playPayload = parsePlayFromSearch(window.location.search);
    if (playPayload) {
      playParamConsumedRef.current = true;
      setDeckSeed(playPayload.seed);
      setVibeFilter(
        playPayload.deck === 'cozy-15'
          ? 'cafe'
          : playPayload.deck === 'rainy-sanctuary'
            ? 'dinner'
            : playPayload.deck === 'golden-hour'
              ? 'walk'
              : 'all'
      );
      if (playPayload.cardSnapshots && playPayload.cardSnapshots.length > 0) {
        setIncomingPartnerCards(
          playPayload.cardSnapshots.map((snap, idx) => ({
            id: snap.id || `deal-${playPayload.deck}-${playPayload.seed}-${idx}`,
            templateId: `snap-${idx}`,
            deck: playPayload.deck,
            title: 'Partner Pick',
            subtitle:
              snap.subtitle ||
              'Grab a quiet corner seat and pick one treat or drink for each other.',
            venueName: snap.venueName,
            neighborhood: snap.neighborhood || playPayload.areaLabel,
            city: playPayload.areaLabel,
            address: `${snap.neighborhood || playPayload.areaLabel}, ${playPayload.areaLabel}`,
            lat: snap.lat,
            lng: snap.lng,
            category: snap.category,
            budgetLabel: '$$',
            walkMinsYou: snap.walkMins,
            walkMinsPartner: snap.walkMins,
            clue: 'Meet near the neighborhood midpoint.',
            dressVibe: 'Cozy casual',
          }))
        );
      }
      if (playPayload.turn1) {
        setIncomingPartnerTurn(playPayload.turn1);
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
      showToast('Your partner voted — tap Yes or Skip on these 5 spots to match!');
    }
  }, [applyLocationSelection, showToast]);

  // Real auto-location on startup
  useEffect(() => {
    if (standaloneInvite || playParamConsumedRef.current) return;
    let mounted = true;
    const initLocation = async () => {
      try {
        const perm = await checkGeolocationPermission();
        if (!mounted) return;
        if (perm === 'granted') {
          const gpsLoc = await detectUserLocation();
          if (mounted && (gpsLoc.source === 'gps' || gpsLoc.source === 'edge-ip')) {
            await applyLocationSelection(
              { label: gpsLoc.label, city: gpsLoc.city, lat: gpsLoc.lat, lng: gpsLoc.lng },
              true,
              gpsLoc.source,
              gpsLoc.source === 'edge-ip'
                ? 'Approximate area — tap Locate Me for exact GPS'
                : null
            );
            return;
          }
        }
        const edgeLoc = await detectEdgeLocation();
        if (mounted && edgeLoc) {
          await applyLocationSelection(
            { label: edgeLoc.label, city: edgeLoc.city, lat: edgeLoc.lat, lng: edgeLoc.lng },
            true,
            'edge-ip',
            'Approximate area — tap Locate Me for exact GPS'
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
            null
          );
        }
      } catch {
        // Stay gracefully on fallback
      }
    };
    void initLocation();
    return () => {
      mounted = false;
    };
  }, []);

  const handleAutoDetectLocation = useCallback(async () => {
    setIsLocating(true);
    try {
      const detected = await detectUserLocation();
      await applyLocationSelection(
        { label: detected.label, city: detected.city, lat: detected.lat, lng: detected.lng },
        true,
        detected.source,
        detected.source === 'gps' ? null : 'Search any neighborhood above or drop a pin'
      );
      showToast(`Centered near ${detected.label}.`);
    } catch {
      setIsLocating(false);
      showToast('Could not detect GPS. Search your neighborhood at the top.');
    }
  }, [applyLocationSelection, showToast]);

  const handlePickMapLocation = useCallback(
    async (lat: number, lng: number) => {
      setPinDropMode(false);
      setIsLocating(true);
      try {
        const rev = await reverseGeocode(lat, lng);
        const label = rev?.label || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
        await applyLocationSelection(
          { label, city: rev?.city || label, lat, lng },
          true,
          'manual',
          null
        );
        showToast(`Moved to ${label}.`);
      } finally {
        setIsLocating(false);
      }
    },
    [applyLocationSelection, showToast]
  );

  // Choose / Match a Spot -> Save to Plans & Show "It's a Date!"
  const handlePickSpot = (
    card: DealtDraftCard,
    dateIdea: string,
    matchedTogether = false
  ) => {
    const now = new Date();
    const label = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const newPlan: SavedDatePlan = {
      id: `plan-${Date.now()}`,
      venueName: card.venueName,
      neighborhood: card.neighborhood,
      city: card.city,
      address: card.address,
      lat: card.lat,
      lng: card.lng,
      walkMins: card.walkMinsYou,
      categoryLabel: card.title,
      dateIdea,
      createdAtLabel: label,
      matchedTogether,
      placeId: card.id,
      image: card.image,
      website: card.website,
      wikimediaCommons: card.wikimediaCommons,
    };
    setPlans((prev) => [
      newPlan,
      ...prev.filter((p) => p.venueName !== newPlan.venueName),
    ]);
    setChosenPlan(newPlan);
    setFocusedPlaceId(card.id);
    setCameraNonce((n) => n + 1);
  };

  const handleSelectPlan = (plan: SavedDatePlan) => {
    setChosenPlan(plan);
    setFocusedPlaceId(plan.placeId || plan.id);
    setActiveLocation({
      label: plan.neighborhood,
      city: plan.city,
      lat: plan.lat,
      lng: plan.lng,
    });
    setCameraNonce((n) => n + 1);
    if (viewMode === 'mobile') {
      setIosTab('pick');
      setIosSheetState('half');
    }
  };

  const handleDeletePlan = (planId: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== planId));
    setChosenPlan((prev) => (prev?.id === planId ? null : prev));
    showToast('Saved plan removed.');
  };

  const handleMapSelectPlace = (pid: string) => {
    setFocusedPlaceId(pid);
    const matchedCard = dealtCards.find((c) => c.id === pid);
    if (matchedCard) {
      if (chosenPlan) setChosenPlan(null);
      if (viewMode === 'mobile') {
        setIosTab('pick');
        if (iosSheetState === 'peek') setIosSheetState('half');
      }
      return;
    }
    const matchedPlan = plans.find((p) => (p.placeId || p.id) === pid);
    if (matchedPlan) {
      handleSelectPlan(matchedPlan);
    }
  };

  const handleNewDate = () => {
    setChosenPlan(null);
    setIncomingPartnerTurn(null);
    setIncomingPartnerCards(null);
    setDeckSeed((s) => s + 97);
    setIosDrawerOpen(false);
    setMobileDrawerOpen(false);
    if (viewMode === 'mobile') {
      setIosTab('pick');
      setIosSheetState('half');
    }
  };

  // Memories (Polaroids)
  const handleSaveMemory = async (memory: PolaroidMemory) => {
    await savePolaroidMemory(memory);
    const refreshed = await loadPolaroidMemories('newest');
    setMemories(refreshed);
    showToast(`Saved Polaroid for ${memory.venueName}.`);
  };

  const handleDeleteMemory = async (memoryId: string) => {
    await deletePolaroidMemory(memoryId);
    const refreshed = await loadPolaroidMemories('newest');
    setMemories(refreshed);
    showToast('Memory removed.');
  };

  const handleSelectMemory = (mem: PolaroidMemory) => {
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
      walkMinsYou: mem.walkMinsYou,
      walkMinsPartner: mem.walkMinsPartner,
      existingMemory: mem,
    });
  };

  const openNewPolaroidFromPlan = (plan?: SavedDatePlan | null) => {
    const targetCard = dealtCards[0];
    setPolaroidSeed({
      venueName: plan?.venueName || targetCard?.venueName || `${activeLocation.label} Date`,
      neighborhood: plan?.neighborhood || targetCard?.neighborhood || activeLocation.label,
      city: plan?.city || targetCard?.city || activeLocation.city || activeLocation.label,
      lat: plan?.lat ?? targetCard?.lat ?? activeMidpoint.lat,
      lng: plan?.lng ?? targetCard?.lng ?? activeMidpoint.lng,
      walkMinsYou: plan?.walkMins ?? targetCard?.walkMinsYou ?? 9,
      walkMinsPartner: (plan?.walkMins ?? targetCard?.walkMinsPartner ?? 10),
    });
  };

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
          <section className="desktop-shell" aria-label="You and Me Workspace">
            {mobileDrawerOpen && (
              <div
                className="mobile-drawer-scrim"
                onClick={() => setMobileDrawerOpen(false)}
                aria-hidden="true"
              />
            )}

            {/* Left Sidebar: Calm 2-Tab Plans & Memories (becomes slide-over drawer on mobile <= 960px) */}
            <HistorySidebar
              plans={plans}
              activePlanId={chosenPlan?.id}
              memories={memories}
              isMobileOpen={mobileDrawerOpen}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              onNewDate={handleNewDate}
              onSelectPlan={handleSelectPlan}
              onDeletePlan={handleDeletePlan}
              onSelectMemory={handleSelectMemory}
              onOpenNewPolaroid={() => openNewPolaroidFromPlan(chosenPlan)}
              onOpenSettings={() => setSettingsOpen(true)}
            />

            {/* Center Stage: Calm, Uncluttered Map */}
            <section className="pane pane-map" aria-label="Interactive Map">
              {/* Mobile-only menu trigger (visible at <= 960px) */}
              <button
                type="button"
                className="mobile-menu-trigger"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open Plans, Memories, and Settings menu"
              >
                <Menu size={18} strokeWidth={2} aria-hidden="true" />
              </button>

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
                partnerJoined={false}
                partnerName="Partner"
                onSelectLocation={(loc) => {
                  setIncomingPartnerCards(null);
                  void applyLocationSelection(loc, false, 'manual', null);
                }}
                onAutoDetectLocation={() => {
                  setIncomingPartnerCards(null);
                  void handleAutoDetectLocation();
                }}
                onTogglePinDrop={() => setPinDropMode((v) => !v)}
                onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
                onFontChange={(fontPairing) => setSettings((prev) => ({ ...prev, fontPairing }))}
                onViewModeChange={setViewMode}
              />

              <MapCanvas
                places={mapPlaces}
                activePlaceIds={activeMapPlaceIds}
                selectedPlaceId={focusedPlaceId}
                midpoint={activeMidpoint}
                theme={settings.theme}
                savedOnly={savedOnly}
                cameraNonce={cameraNonce}
                isLocating={isLocating}
                pinDropMode={pinDropMode}
                polaroidMemories={memories}
                onLocateMe={() => void handleAutoDetectLocation()}
                onPickMapLocation={(lat, lng) => void handlePickMapLocation(lat, lng)}
                onCancelPinDrop={() => setPinDropMode(false)}
                onToggleSavedOnly={handleToggleSavedOnly}
                onSelectPlace={handleMapSelectPlace}
                onSelectMemory={(memId) => {
                  const found = memories.find((m) => m.id === memId);
                  if (found) handleSelectMemory(found);
                }}
              />
            </section>

            {/* Right Stage: 1-Card-at-a-Time Date Picker */}
            <GameTablePane
              vibeFilter={vibeFilter}
              cards={dealtCards}
              deckSeed={deckSeed}
              areaLabel={activeLocation.label}
              midpoint={{ lat: activeMidpoint.lat, lng: activeMidpoint.lng }}
              focusedPlaceId={focusedPlaceId}
              chosenPlan={chosenPlan}
              incomingPartnerTurn={incomingPartnerTurn}
              onVibeFilterChange={(v) => {
                setIncomingPartnerCards(null);
                setVibeFilter(v);
                setChosenPlan(null);
              }}
              onNeedFreshCards={() => {
                setIncomingPartnerCards(null);
                setDeckSeed((s) => s + 97);
              }}
              onFocusCard={(card) => setFocusedPlaceId(card.id)}
              onPickSpot={handlePickSpot}
              onClearChosenPlan={() => setChosenPlan(null)}
              onClearIncomingTurn={() => {
                setIncomingPartnerTurn(null);
                setIncomingPartnerCards(null);
              }}
              onOpenSurpriseInvite={(plan) => setInvitePlan(plan)}
              onOpenSaveMemory={(plan) => openNewPolaroidFromPlan(plan)}
              onToast={showToast}
            />
          </section>
        ) : (
          /* Clean iOS Mobile Preview Frame */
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
                  partnerJoined={false}
                  partnerName="Partner"
                  isIos={true}
                  onSelectLocation={(loc) => {
                    setIncomingPartnerCards(null);
                    void applyLocationSelection(loc, false, 'manual', null);
                  }}
                  onAutoDetectLocation={() => {
                    setIncomingPartnerCards(null);
                    void handleAutoDetectLocation();
                  }}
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
                    aria-label="Open menu"
                  >
                    <Menu size={17} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </div>

                <MapCanvas
                  places={mapPlaces}
                  activePlaceIds={activeMapPlaceIds}
                  selectedPlaceId={focusedPlaceId}
                  midpoint={activeMidpoint}
                  theme={settings.theme}
                  savedOnly={savedOnly}
                  compactIos={true}
                  cameraNonce={cameraNonce}
                  isLocating={isLocating}
                  pinDropMode={pinDropMode}
                  polaroidMemories={memories}
                  onLocateMe={() => void handleAutoDetectLocation()}
                  onPickMapLocation={(lat, lng) => void handlePickMapLocation(lat, lng)}
                  onCancelPinDrop={() => setPinDropMode(false)}
                  onToggleSavedOnly={handleToggleSavedOnly}
                  onSelectPlace={handleMapSelectPlace}
                  onSelectMemory={(memId) => {
                    const found = memories.find((m) => m.id === memId);
                    if (found) handleSelectMemory(found);
                  }}
                />

                {iosDrawerOpen && (
                  <>
                    <div
                      className="ios-drawer-scrim"
                      onClick={() => setIosDrawerOpen(false)}
                    />
                    <aside className="ios-drawer" aria-label="Menu">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div className="brand-lockup">
                          <div className="brand-medallion" style={{ width: 32, height: 32 }}>
                            <img
                              src="/images/brand-emblem.png"
                              alt=""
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
                          aria-label="Close menu"
                        >
                          <X size={16} strokeWidth={1.85} aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        className="btn-primary"
                        style={{ minHeight: 44 }}
                        onClick={handleNewDate}
                      >
                        <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                        <span>New Date</span>
                      </button>

                      <button
                        type="button"
                        className="btn-soft"
                        style={{ minHeight: 44 }}
                        onClick={() => {
                          setIosDrawerOpen(false);
                          openNewPolaroidFromPlan(chosenPlan);
                        }}
                      >
                        <Camera size={16} strokeWidth={2} aria-hidden="true" />
                        <span>Save Polaroid Memory</span>
                      </button>

                      <button
                        type="button"
                        className="settings-dock-btn"
                        style={{ marginTop: 'auto', minHeight: 44 }}
                        onClick={() => {
                          setIosDrawerOpen(false);
                          setSettingsOpen(true);
                        }}
                      >
                        <span className="settings-dock-left">
                          <SlidersHorizontal size={15} strokeWidth={1.9} aria-hidden="true" />
                          <span>Settings</span>
                        </span>
                      </button>
                    </aside>
                  </>
                )}

                <section
                  className={`ios-sheet${iosSheetState === 'peek' ? ' is-peek' : iosSheetState === 'full' ? ' is-full' : ''}`}
                  aria-label="Date Picker Sheet"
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
                        className={`seg-btn${iosTab === 'pick' ? ' is-active' : ''}`}
                        style={{ height: 30, fontSize: 13.5 }}
                        onClick={() => {
                          setIosTab('pick');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Pick a Date
                      </button>
                      <button
                        type="button"
                        className={`seg-btn${iosTab === 'saved' ? ' is-active' : ''}`}
                        style={{ height: 30, fontSize: 13.5 }}
                        onClick={() => {
                          setIosTab('saved');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Saved
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ height: 30, padding: '0 10px', fontSize: 12.5 }}
                      onClick={() =>
                        setIosSheetState((s) => (s === 'full' ? 'half' : 'full'))
                      }
                    >
                      {iosSheetState === 'full' ? 'Collapse' : 'Expand'}
                    </button>
                  </div>

                  <div className="ios-sheet-body">
                    {iosTab === 'pick' ? (
                      <GameTablePane
                        vibeFilter={vibeFilter}
                        cards={dealtCards}
                        deckSeed={deckSeed}
                        areaLabel={activeLocation.label}
                        midpoint={{ lat: activeMidpoint.lat, lng: activeMidpoint.lng }}
                        focusedPlaceId={focusedPlaceId}
                        chosenPlan={chosenPlan}
                        incomingPartnerTurn={incomingPartnerTurn}
                        compactIos={true}
                        onVibeFilterChange={(v) => {
                          setIncomingPartnerCards(null);
                          setVibeFilter(v);
                          setChosenPlan(null);
                        }}
                        onNeedFreshCards={() => {
                          setIncomingPartnerCards(null);
                          setDeckSeed((s) => s + 97);
                        }}
                        onFocusCard={(card) => setFocusedPlaceId(card.id)}
                        onPickSpot={handlePickSpot}
                        onClearChosenPlan={() => setChosenPlan(null)}
                        onClearIncomingTurn={() => {
                          setIncomingPartnerTurn(null);
                          setIncomingPartnerCards(null);
                        }}
                        onOpenSurpriseInvite={(plan) => setInvitePlan(plan)}
                        onOpenSaveMemory={(plan) => openNewPolaroidFromPlan(plan)}
                        onToast={showToast}
                      />
                    ) : (
                      <div style={{ padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {plans.map((p) => (
                          <div key={p.id} className="plan-list-row">
                            <button
                              type="button"
                              className="thread-item"
                              onClick={() => handleSelectPlan(p)}
                            >
                              <div className="thread-top">
                                <span className="thread-title">{p.venueName}</span>
                                <span className="thread-time tabular">{p.createdAtLabel}</span>
                              </div>
                              <span className="thread-sub">{p.neighborhood} · {p.walkMins} min walk</span>
                            </button>
                            <button
                              type="button"
                              className="plan-delete-btn"
                              aria-label={`Delete saved plan ${p.venueName}`}
                              onClick={() => handleDeletePlan(p.id)}
                            >
                              <Trash2 size={14} strokeWidth={1.9} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                        {memories.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className="thread-item"
                            onClick={() => handleSelectMemory(m)}
                          >
                            <div className="thread-top">
                              <span className="thread-title">{m.venueName}</span>
                              <span className="thread-time tabular">{m.dateISO}</span>
                            </div>
                            <span className="thread-sub">{m.youNote}</span>
                          </button>
                        ))}
                        {plans.length === 0 && memories.length === 0 && (
                          <p style={{ fontSize: 14, color: 'var(--ink-secondary)', textAlign: 'center', padding: 16 }}>
                            Picked dates and Polaroid memories will appear here.
                          </p>
                        )}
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
          onUpdateSettings={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {invitePlan && (
        <DateInviteModal
          places={[planToMapPlace(invitePlan), ...mapPlaces.filter((p) => p.id !== (invitePlan.placeId || invitePlan.id))]}
          initialPlaceId={invitePlan.placeId || invitePlan.id}
          initialPlotTwist={invitePlan.dateIdea}
          theme={settings.theme}
          fontPairing={settings.fontPairing}
          onToast={showToast}
          onClose={() => setInvitePlan(null)}
        />
      )}

      {polaroidSeed && (
        <PolaroidPassportModal
          seed={polaroidSeed}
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
