import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Heart, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_MIDPOINT,
  SEED_PLACES,
  SURPRISE_US_PROMPTS,
} from './data/seedData';
import type { ActiveLocationContext } from './services/aiService';
import {
  detectPastedSocialUrl,
  handleOpenRouterCallback,
  runDiscoveryQuery,
} from './services/aiService';
import {
  checkGeolocationPermission,
  createMidpointAroundArea,
  detectUserLocation,
  fetchNearbyDiningPlaces,
} from './services/geocoding';
import {
  loadCustomPlaces,
  loadSavedPlaceIds,
  loadSettings,
  loadThreads,
  loadVisitedStampIds,
  saveCustomPlaces,
  saveSavedPlaceIds,
  saveSettings,
  saveThreads,
  saveVisitedStampIds,
} from './services/storage';
import type {
  AppSettings,
  ChatMessage,
  CravingMixerInput,
  DateInvitePayload,
  DateThread,
  DiscoveryTrace,
  Place,
  SocialSourceKey,
  ThemeKey,
} from './types';
import { parseInviteFromSearch, parseTableFromSearch } from './utils/inviteUrl';
import { DynamicIsland } from './components/DynamicIsland';
import { HistorySidebar } from './components/HistorySidebar';
import { MapCanvas } from './components/MapCanvas';
import { PlaceCard } from './components/PlaceCard';
import { ChatPane } from './components/ChatPane';
import { SettingsModal } from './components/SettingsModal';
import { InviteTableModal } from './components/InviteTableModal';
import { DateInviteModal } from './components/DateInviteModal';
import { StandaloneInviteView } from './components/StandaloneInviteView';

const THEME_COLORS: Record<ThemeKey, string> = {
  patisserie: '#FFF7F5',
  peach: '#FFF8F0',
  lavender: '#251D36',
};

function nowTimeLabel(): string {
  const d = new Date();
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const suf = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suf}`;
}

export const App: React.FC = () => {
  const [standaloneInvite, setStandaloneInvite] = useState<DateInvitePayload | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseInviteFromSearch(window.location.search);
  });

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [threads, setThreads] = useState<DateThread[]>(() => loadThreads());
  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => loadThreads()[0]?.id || 'thread-friday-matcha'
  );
  const [customPlaces, setCustomPlaces] = useState<Place[]>(() => loadCustomPlaces());
  const [savedPlaceIds, setSavedPlaceIds] = useState<string[]>(() => loadSavedPlaceIds());
  const [visitedStampIds, setVisitedStampIds] = useState<string[]>(() => loadVisitedStampIds());

  const [activeLocation, setActiveLocation] = useState<ActiveLocationContext>({
    label: 'Nakameguro',
    city: 'Tokyo',
    lat: DEFAULT_MIDPOINT.lat,
    lng: DEFAULT_MIDPOINT.lng,
  });
  const [isLocating, setIsLocating] = useState(false);

  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [savedOnly, setSavedOnly] = useState(false);
  const [desktopCardHidden, setDesktopCardHidden] = useState(false);
  const [liveTrace, setLiveTrace] = useState<DiscoveryTrace | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inviteTableOpen, setInviteTableOpen] = useState(false);
  const [dateInvitePlaceId, setDateInvitePlaceId] = useState<string | null>(null);

  const [iosTab, setIosTab] = useState<'place' | 'chat'>('place');
  const [iosSheetState, setIosSheetState] = useState<'peek' | 'half' | 'full'>('half');
  const [iosDrawerOpen, setIosDrawerOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const surpriseIdxRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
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

  // Persist to localStorage
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveThreads(threads), [threads]);
  useEffect(() => saveCustomPlaces(customPlaces), [customPlaces]);
  useEffect(() => saveSavedPlaceIds(savedPlaceIds), [savedPlaceIds]);
  useEffect(() => saveVisitedStampIds(visitedStampIds), [visitedStampIds]);

  // Global Escape key listener for active modals and iOS drawer
  useEffect(() => {
    if (!dateInvitePlaceId && !inviteTableOpen && !settingsOpen && !iosDrawerOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (dateInvitePlaceId) {
        setDateInvitePlaceId(null);
      } else if (inviteTableOpen) {
        setInviteTableOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (iosDrawerOpen) {
        setIosDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [dateInvitePlaceId, inviteTableOpen, settingsOpen, iosDrawerOpen]);

  // Handle ?code=... (OpenRouter PKCE callback) and ?table=... (Shared table URL)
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

    const tablePayload = parseTableFromSearch(window.location.search);
    if (tablePayload) {
      showToast(`Joined shared table ${tablePayload.roomCode} (${tablePayload.threadTitle}).`);
    }
  }, [showToast]);

  // Merge seed places + discovered nearby/AI places
  const places: Place[] = useMemo(() => {
    const savedSet = new Set(savedPlaceIds);
    const stampSet = new Set(visitedStampIds);
    const merged = [...SEED_PLACES];
    const existingIds = new Set(merged.map((p) => p.id));
    for (const cp of customPlaces) {
      if (!existingIds.has(cp.id)) {
        merged.push(cp);
        existingIds.add(cp.id);
      }
    }
    return merged.map((p) => ({
      ...p,
      saved: savedSet.has(p.id),
      visitedStamp: stampSet.has(p.id),
    }));
  }, [customPlaces, savedPlaceIds, visitedStampIds]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0],
    [threads, activeThreadId]
  );

  const enabledSources: SocialSourceKey[] = useMemo(
    () =>
      (Object.keys(settings.enabledSocialApps) as SocialSourceKey[]).filter(
        (k) => settings.enabledSocialApps[k]
      ),
    [settings.enabledSocialApps]
  );

  const selectedPlace = useMemo(() => {
    const id = activeThread?.selectedPlaceId || activeThread?.activePlaceIds[0];
    return places.find((p) => p.id === id) || places[0];
  }, [places, activeThread]);

  const updateActiveThread = useCallback(
    (updater: (t: DateThread) => DateThread) => {
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThread.id ? updater(t) : t))
      );
    },
    [activeThread.id]
  );

  // Switch active map area & fetch real nearby dining spots via Overpass/fallback
  const applyLocationSelection = useCallback(
    async (loc: ActiveLocationContext, silent = false) => {
      setActiveLocation(loc);
      setIsLocating(true);
      try {
        const isNakameguro =
          Math.abs(loc.lat - DEFAULT_MIDPOINT.lat) < 0.008 &&
          Math.abs(loc.lng - DEFAULT_MIDPOINT.lng) < 0.008;

        const nearby = isNakameguro
          ? SEED_PLACES.slice(0, 4)
          : await fetchNearbyDiningPlaces(loc.lat, loc.lng, loc.label);

        if (nearby.length > 0) {
          setCustomPlaces((prev) => {
            const existing = new Set([...SEED_PLACES.map((p) => p.id), ...prev.map((p) => p.id)]);
            const additions = nearby.filter((p) => !existing.has(p.id));
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });

          const newMidpoint = isNakameguro
            ? DEFAULT_MIDPOINT
            : createMidpointAroundArea(loc.lat, loc.lng, loc.label);
          const ids = nearby.map((p) => p.id);

          setDesktopCardHidden(false);
          updateActiveThread((t) => ({
            ...t,
            subtitle: `${loc.label} · ${ids.length} nearby spots`,
            midpoint: newMidpoint,
            activePlaceIds: ids,
            selectedPlaceId: ids[0],
          }));
        }
        if (!silent) {
          showToast(`Exploring dining near ${loc.label}.`);
        }
      } finally {
        setIsLocating(false);
      }
    },
    [updateActiveThread, showToast]
  );

  const handleAutoDetectLocation = useCallback(async () => {
    setIsLocating(true);
    try {
      const detected = await detectUserLocation();
      await applyLocationSelection(
        {
          label: detected.label,
          city: detected.city,
          lat: detected.lat,
          lng: detected.lng,
        },
        false
      );
    } catch {
      setIsLocating(false);
      showToast('Using Nakameguro default area.');
    }
  }, [applyLocationSelection, showToast]);

  // Subtle silent auto-detect on mount ONLY if geolocation permission is already granted
  useEffect(() => {
    let mounted = true;
    checkGeolocationPermission()
      .then((perm) => {
        if (mounted && perm === 'granted') {
          detectUserLocation()
            .then((loc) => {
              if (mounted && loc.source === 'gps') {
                void applyLocationSelection(
                  { label: loc.label, city: loc.city, lat: loc.lat, lng: loc.lng },
                  true
                );
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectPlace = useCallback(
    (placeId: string) => {
      setDesktopCardHidden(false);
      updateActiveThread((t) => ({
        ...t,
        activePlaceIds: t.activePlaceIds.includes(placeId)
          ? t.activePlaceIds
          : [placeId, ...t.activePlaceIds],
        selectedPlaceId: placeId,
      }));
      if (viewMode === 'mobile') {
        setIosTab('place');
        if (iosSheetState === 'peek') setIosSheetState('half');
      }
    },
    [updateActiveThread, viewMode, iosSheetState]
  );

  const handleToggleSave = useCallback(
    (placeId: string) => {
      const target = places.find((p) => p.id === placeId);
      setSavedPlaceIds((prev) => {
        const exists = prev.includes(placeId);
        showToast(
          exists
            ? `Removed ${target?.name || 'spot'} from Saved.`
            : `Saved ${target?.name || 'spot'} together.`
        );
        return exists ? prev.filter((id) => id !== placeId) : [...prev, placeId];
      });
    },
    [places, showToast]
  );

  const handleToggleStamp = useCallback(
    (placeId: string) => {
      const target = places.find((p) => p.id === placeId);
      setVisitedStampIds((prev) => {
        const exists = prev.includes(placeId);
        showToast(
          exists
            ? `Removed passport stamp for ${target?.name || 'spot'}.`
            : `Collected Foodie Passport stamp for ${target?.name || 'spot'}.`
        );
        return exists ? prev.filter((id) => id !== placeId) : [...prev, placeId];
      });
    },
    [places, showToast]
  );

  const executeDiscovery = useCallback(
    async (
      promptText: string,
      options?: {
        senderRole?: 'you' | 'partner';
        senderName?: string;
        cravingMixer?: CravingMixerInput;
      }
    ) => {
      if (isBusy) return;
      const trimmed = promptText.trim();
      if (!trimmed) return;

      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: options?.senderRole || 'you',
        senderName: options?.senderName || 'You',
        text: trimmed,
        timestamp: nowTimeLabel(),
      };

      setSavedOnly(false);
      setIsBusy(true);
      updateActiveThread((t) => ({
        ...t,
        updatedAt: 'Just now',
        messages: [...t.messages, userMsg],
      }));

      const pastedMatch = detectPastedSocialUrl(trimmed);
      const localPlaces = places.filter(
        (p) => Math.hypot(p.lat - activeLocation.lat, p.lng - activeLocation.lng) < 0.35
      );
      const scopedPlaces = localPlaces.length > 0 ? localPlaces : places;

      try {
        const result = await runDiscoveryQuery({
          prompt: trimmed,
          cravingMixer: options?.cravingMixer,
          pastedUrl: pastedMatch?.url,
          enabledSources,
          settings,
          history: [...activeThread.messages, userMsg],
          knownPlaces: scopedPlaces,
          availablePlaces: scopedPlaces,
          activeLocation,
          onTraceUpdate: (trace) => setLiveTrace(trace),
        });

        if (result.resolvedLocation) {
          setActiveLocation(result.resolvedLocation);
        }

        const knownIds = new Set(places.map((p) => p.id));
        const newlyAdded = result.places.filter((p) => !knownIds.has(p.id));
        if (newlyAdded.length > 0) {
          setCustomPlaces((prev) => [...prev, ...newlyAdded]);
        }

        const resultIds = result.places.map((p) => p.id);
        const aiMsg: ChatMessage = {
          id: `msg-ai-${Date.now()}`,
          role: 'assistant',
          senderName: 'You & Me Concierge',
          text: result.replyText,
          timestamp: nowTimeLabel(),
          discoveryTrace: result.trace,
          placeIds: resultIds,
        };

        setDesktopCardHidden(false);
        updateActiveThread((t) => ({
          ...t,
          subtitle: `${resultIds.length} verified picks · ${result.trace.totalSignals} signals`,
          updatedAt: 'Just now',
          activePlaceIds: resultIds.length > 0 ? resultIds : t.activePlaceIds,
          selectedPlaceId: resultIds[0] || t.selectedPlaceId,
          midpoint: result.midpoint || t.midpoint,
          messages: [...t.messages, aiMsg],
        }));
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `msg-err-${Date.now()}`,
          role: 'assistant',
          senderName: 'You & Me Concierge',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach your AI provider right now. Try switching to Instant AI in Settings.',
          timestamp: nowTimeLabel(),
        };
        updateActiveThread((t) => ({
          ...t,
          messages: [...t.messages, errMsg],
        }));
      } finally {
        setLiveTrace(null);
        setIsBusy(false);
      }
    },
    [
      isBusy,
      updateActiveThread,
      enabledSources,
      settings,
      activeThread.messages,
      places,
      activeLocation,
    ]
  );

  const handleNewThread = () => {
    const newId = `thread-${Date.now()}`;
    const currentMidpoint = activeThread.midpoint || DEFAULT_MIDPOINT;
    const defaultIds = activeThread.activePlaceIds.slice(0, 3);
    const newThread: DateThread = {
      id: newId,
      title: 'New Date Idea',
      subtitle: `Near ${activeLocation.label}`,
      updatedAt: 'Just now',
      activePlaceIds:
        defaultIds.length > 0
          ? defaultIds
          : ['matcha-kissa-nori', 'siam-and-nonna', 'menya-tsuki-ramen'],
      selectedPlaceId: defaultIds[0] || 'siam-and-nonna',
      partnerJoined: false,
      partnerName: 'Maya',
      roomCode: `YNM-${Math.floor(100 + Math.random() * 899)}`,
      roomSlug: `table-${Date.now().toString(36).slice(-4)}`,
      midpoint: currentMidpoint,
      messages: [
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          senderName: 'You & Me Concierge',
          text: `Ready for a new plan near ${activeLocation.label}. Share a craving, use Craving Mixer below, tap Surprise Us, or paste a social spot link.`,
          timestamp: nowTimeLabel(),
          placeIds: defaultIds.slice(0, 2),
        },
      ],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
    setDesktopCardHidden(false);
    setIosDrawerOpen(false);
    showToast('Started a new Date Idea.');
  };

  const handleSurpriseUs = () => {
    const prompt =
      SURPRISE_US_PROMPTS[surpriseIdxRef.current % SURPRISE_US_PROMPTS.length];
    surpriseIdxRef.current += 1;
    setIosDrawerOpen(false);
    void executeDiscovery(prompt);
  };

  const handleRunMixer = (mixer: CravingMixerInput) => {
    const text = `Craving Mixer: I want ${mixer.personACraving}, and ${mixer.personBName || 'Maya'} wants ${mixer.personBCraving} near ${activeLocation.label}.`;
    void executeDiscovery(text, { cravingMixer: mixer });
  };

  const handleSimulatePartnerJoin = () => {
    setInviteTableOpen(false);
    const partnerName = activeThread.partnerName || 'Maya';
    updateActiveThread((t) => ({
      ...t,
      partnerJoined: true,
      partnerName,
    }));
    showToast(`${partnerName} joined your table.`);
    if (viewMode === 'mobile') {
      setIosTab('chat');
      if (iosSheetState === 'peek') setIosSheetState('half');
    }
    void executeDiscovery(
      'Could we do somewhere cozy near the canal with matcha dessert after?',
      { senderRole: 'partner', senderName: partnerName }
    );
  };

  const handleDateInviteRsvp = (
    payload: DateInvitePayload,
    dateLabel: string,
    status: 'accepted' | 'reschedule'
  ) => {
    const rsvpMsg: ChatMessage = {
      id: `rsvp-${Date.now()}`,
      role: 'rsvp',
      senderName: payload.guestName,
      text:
        status === 'accepted'
          ? `${payload.guestName} accepted ${payload.venueName}`
          : `${payload.guestName} suggested another time for ${payload.venueName}`,
      timestamp: nowTimeLabel(),
      rsvpMeta: {
        venueName: payload.venueName,
        dateLabel,
        status,
        guestName: payload.guestName,
        note: payload.personalNote,
      },
    };
    updateActiveThread((t) => ({
      ...t,
      updatedAt: 'Just now',
      messages: [...t.messages, rsvpMsg],
    }));
    showToast(
      status === 'accepted'
        ? 'Accepted and added to Our Dates.'
        : 'Marked to suggest another time.'
    );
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
          <section className="desktop-shell" aria-label="Full-Bleed 3-Column Workspace">
            {/* Left Rail with Bottom-Left Settings Dock */}
            <HistorySidebar
              threads={threads}
              activeThreadId={activeThread.id}
              places={places}
              activeProvider={settings.activeProvider}
              onSelectThread={(id) => {
                setActiveThreadId(id);
                setDesktopCardHidden(false);
              }}
              onNewThread={handleNewThread}
              onFocusPlace={handleSelectPlace}
              onOpenSettings={() => setSettingsOpen(true)}
            />

            {/* Full-Height Center Map + Top-Center Dynamic Island + Calm Place Card */}
            <section className="pane pane-map" aria-label="Interactive Map">
              <DynamicIsland
                areaLabel={activeLocation.label}
                theme={settings.theme}
                fontPairing={settings.fontPairing}
                viewMode={viewMode}
                liveTrace={liveTrace}
                isLocating={isLocating}
                partnerJoined={Boolean(activeThread.partnerJoined)}
                partnerName={activeThread.partnerName || 'Maya'}
                onSelectLocation={(loc) => void applyLocationSelection(loc)}
                onAutoDetectLocation={() => void handleAutoDetectLocation()}
                onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
                onFontChange={(fontPairing) => setSettings((prev) => ({ ...prev, fontPairing }))}
                onViewModeChange={setViewMode}
              />

              <MapCanvas
                places={places}
                activePlaceIds={activeThread.activePlaceIds}
                selectedPlaceId={activeThread.selectedPlaceId}
                midpoint={activeThread.midpoint || DEFAULT_MIDPOINT}
                theme={settings.theme}
                savedOnly={savedOnly}
                onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
                onSelectPlace={handleSelectPlace}
              />

              {selectedPlace && !desktopCardHidden && (
                <PlaceCard
                  place={selectedPlace}
                  enabledSources={enabledSources}
                  onClose={() => setDesktopCardHidden(true)}
                  onToggleSave={handleToggleSave}
                  onToggleStamp={handleToggleStamp}
                  onOpenDateInvite={(pid) => setDateInvitePlaceId(pid)}
                  onToast={showToast}
                />
              )}
            </section>

            {/* Calm Right Chat */}
            <ChatPane
              messages={activeThread.messages}
              places={places}
              activeProvider={settings.activeProvider}
              partnerJoined={Boolean(activeThread.partnerJoined)}
              partnerName={activeThread.partnerName || 'Maya'}
              liveTrace={liveTrace}
              isBusy={isBusy}
              onSendPrompt={(text) => void executeDiscovery(text)}
              onRunMixer={handleRunMixer}
              onSurpriseUs={handleSurpriseUs}
              onFocusPlace={handleSelectPlace}
              onOpenInviteTable={() => setInviteTableOpen(true)}
            />
          </section>
        ) : (
          /* iOS Mobile Preview Frame */
          <section className="mobile-stage" aria-label="iOS Mobile Preview">
            <div className="iphone-frame">
              <div className="ios-screen">
                <div className="ios-status">
                  <span className="tabular">9:41</span>
                  <span className="tabular">5G · 100%</span>
                </div>

                {/* Authentic iOS Dynamic Island Pill */}
                <DynamicIsland
                  areaLabel={activeLocation.label}
                  theme={settings.theme}
                  fontPairing={settings.fontPairing}
                  viewMode={viewMode}
                  liveTrace={liveTrace}
                  isLocating={isLocating}
                  partnerJoined={Boolean(activeThread.partnerJoined)}
                  partnerName={activeThread.partnerName || 'Maya'}
                  isIos={true}
                  onSelectLocation={(loc) => void applyLocationSelection(loc)}
                  onAutoDetectLocation={() => void handleAutoDetectLocation()}
                  onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
                  onFontChange={(fontPairing) => setSettings((prev) => ({ ...prev, fontPairing }))}
                  onViewModeChange={setViewMode}
                />

                <div className="ios-side-triggers">
                  <button
                    type="button"
                    className="ios-round-btn"
                    onClick={() => setIosDrawerOpen(true)}
                    aria-label="Open Navigation Drawer"
                  >
                    <Menu size={17} strokeWidth={1.9} />
                  </button>
                  <button
                    type="button"
                    className={`ios-round-btn${savedOnly ? ' is-active' : ''}`}
                    style={
                      savedOnly
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : undefined
                    }
                    onClick={() => setSavedOnly((v) => !v)}
                    aria-label="Filter Saved spots"
                    aria-pressed={savedOnly}
                  >
                    <Heart size={16} strokeWidth={1.9} fill={savedOnly ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <MapCanvas
                  places={places}
                  activePlaceIds={activeThread.activePlaceIds}
                  selectedPlaceId={activeThread.selectedPlaceId}
                  midpoint={activeThread.midpoint || DEFAULT_MIDPOINT}
                  theme={settings.theme}
                  savedOnly={savedOnly}
                  compactIos={true}
                  onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
                  onSelectPlace={handleSelectPlace}
                />

                {iosDrawerOpen && (
                  <>
                    <div
                      className="ios-drawer-scrim"
                      onClick={() => setIosDrawerOpen(false)}
                    />
                    <aside className="ios-drawer" aria-label="iOS Navigation Drawer">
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

                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handleNewThread}
                      >
                        New Date Idea
                      </button>

                      <div className="thread-list" style={{ padding: 0 }}>
                        {threads.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`thread-item${t.id === activeThread.id ? ' is-active' : ''}`}
                            onClick={() => {
                              setActiveThreadId(t.id);
                              setIosDrawerOpen(false);
                            }}
                          >
                            <div className="thread-top">
                              <span className="thread-title">{t.title}</span>
                              <span className="thread-time tabular">{t.updatedAt}</span>
                            </div>
                            <span className="thread-sub">{t.subtitle}</span>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="settings-dock-btn"
                        style={{ marginTop: 'auto' }}
                        onClick={() => {
                          setIosDrawerOpen(false);
                          setSettingsOpen(true);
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
                  aria-label="Spot Details and Ask Together"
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
                        className={`seg-btn${iosTab === 'place' ? ' is-active' : ''}`}
                        style={{ height: 28, fontSize: 13.5 }}
                        onClick={() => {
                          setIosTab('place');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Spot
                      </button>
                      <button
                        type="button"
                        className={`seg-btn${iosTab === 'chat' ? ' is-active' : ''}`}
                        style={{ height: 28, fontSize: 13.5 }}
                        onClick={() => {
                          setIosTab('chat');
                          if (iosSheetState === 'peek') setIosSheetState('half');
                        }}
                      >
                        Ask Together
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ height: 28, padding: '0 10px', fontSize: 13 }}
                      onClick={() =>
                        setIosSheetState((s) => (s === 'full' ? 'half' : 'full'))
                      }
                    >
                      {iosSheetState === 'full' ? 'Collapse' : 'Expand'}
                    </button>
                  </div>

                  <div className="ios-sheet-body">
                    {iosTab === 'place' && selectedPlace ? (
                      <PlaceCard
                        place={selectedPlace}
                        enabledSources={enabledSources}
                        compact={true}
                        onToggleSave={handleToggleSave}
                        onToggleStamp={handleToggleStamp}
                        onOpenDateInvite={(pid) => setDateInvitePlaceId(pid)}
                        onToast={showToast}
                      />
                    ) : (
                      <ChatPane
                        messages={activeThread.messages}
                        places={places}
                        activeProvider={settings.activeProvider}
                        partnerJoined={Boolean(activeThread.partnerJoined)}
                        partnerName={activeThread.partnerName || 'Maya'}
                        liveTrace={liveTrace}
                        isBusy={isBusy}
                        compactIos={true}
                        onSendPrompt={(text) => void executeDiscovery(text)}
                        onRunMixer={handleRunMixer}
                        onSurpriseUs={handleSurpriseUs}
                        onFocusPlace={handleSelectPlace}
                        onOpenInviteTable={() => setInviteTableOpen(true)}
                      />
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
          onToast={showToast}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {inviteTableOpen && (
        <InviteTableModal
          thread={activeThread}
          allowGuestAiPrompts={settings.allowGuestAiPrompts}
          onToggleAllowGuestAi={(allow) =>
            setSettings((prev) => ({ ...prev, allowGuestAiPrompts: allow }))
          }
          onSimulatePartnerJoin={handleSimulatePartnerJoin}
          onCopySuccess={showToast}
          onClose={() => setInviteTableOpen(false)}
        />
      )}

      {dateInvitePlaceId && (
        <DateInviteModal
          places={places}
          initialPlaceId={dateInvitePlaceId}
          theme={settings.theme}
          fontPairing={settings.fontPairing}
          onAcceptRsvp={(payload, dateLabel) =>
            handleDateInviteRsvp(payload, dateLabel, 'accepted')
          }
          onRescheduleRsvp={(payload, dateLabel) =>
            handleDateInviteRsvp(payload, dateLabel, 'reschedule')
          }
          onToast={showToast}
          onClose={() => setDateInvitePlaceId(null)}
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
