import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Heart, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_MIDPOINT,
  SURPRISE_US_PROMPTS,
  createCleanWelcomeThread,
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
  detectEdgeLocation,
  detectUserLocation,
  fetchNearbyDiningPlaces,
  haversineDistanceKm,
  reverseGeocode,
} from './services/geocoding';
import {
  createSharedRoom,
  getSyncMode,
  joinSharedRoom,
  leaveSharedRoom,
  pushRoomMessage,
  syncRoomMapState,
  type RoomStateSnapshot,
  type SyncMode,
} from './services/roomSync';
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
    () => loadThreads()[0]?.id || 'thread-welcome'
  );
  const [customPlaces, setCustomPlaces] = useState<Place[]>(() => loadCustomPlaces());
  const [savedPlaceIds, setSavedPlaceIds] = useState<string[]>(() => loadSavedPlaceIds());
  const [visitedStampIds, setVisitedStampIds] = useState<string[]>(() => loadVisitedStampIds());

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

  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [savedOnly, setSavedOnly] = useState(false);
  const [desktopCardHidden, setDesktopCardHidden] = useState(false);
  const [liveTrace, setLiveTrace] = useState<DiscoveryTrace | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'apps' | 'ai' | 'style'>('apps');
  const [inviteTableOpen, setInviteTableOpen] = useState(false);
  const [dateInvitePlaceId, setDateInvitePlaceId] = useState<string | null>(null);

  const [syncMode, setSyncMode] = useState<SyncMode>(() => getSyncMode());
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomParticipants, setRoomParticipants] = useState<string[]>(['You']);

  const [iosTab, setIosTab] = useState<'place' | 'chat'>('place');
  const [iosSheetState, setIosSheetState] = useState<'peek' | 'half' | 'full'>('half');
  const [iosDrawerOpen, setIosDrawerOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const surpriseIdxRef = useRef(0);
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeRoomId;

  const openSettings = useCallback((tab: 'apps' | 'ai' | 'style' = 'apps') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 4200);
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

  // Apply incoming shared-table snapshot (BroadcastChannel or Firebase Spark)
  const applyRoomSnapshot = useCallback((snapshot: RoomStateSnapshot) => {
    if (snapshot.places && snapshot.places.length > 0) {
      setCustomPlaces((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        let changed = false;
        for (const p of snapshot.places) {
          if (!map.has(p.id)) {
            map.set(p.id, p);
            changed = true;
          }
        }
        return changed ? Array.from(map.values()) : prev;
      });
    }

    if (snapshot.activeLocation) {
      setActiveLocation((prev) => {
        if (
          prev.label === snapshot.activeLocation?.label &&
          Math.abs(prev.lat - snapshot.activeLocation.lat) < 0.0002 &&
          Math.abs(prev.lng - snapshot.activeLocation.lng) < 0.0002
        ) {
          return prev;
        }
        return snapshot.activeLocation!;
      });
    }

    if (Array.isArray(snapshot.participants) && snapshot.participants.length > 0) {
      setRoomParticipants(snapshot.participants);
    }

    setThreads((prev) =>
      prev.map((t) => {
        if (t.roomSlug !== snapshot.roomId && t.id !== activeThreadId) {
          return t;
        }
        const existingMap = new Map(t.messages.map((m) => [m.id, m]));
        for (const incoming of snapshot.messages || []) {
          existingMap.set(incoming.id, incoming);
        }
        const mergedMessages = Array.from(existingMap.values());
        const otherGuest = (snapshot.participants || []).find(
          (name) => name !== 'You'
        );
        return {
          ...t,
          roomSlug: snapshot.roomId,
          roomCode: snapshot.roomCode || t.roomCode,
          partnerJoined:
            Boolean(t.partnerJoined) || (snapshot.participants?.length || 0) > 1,
          partnerName: otherGuest || t.partnerName || 'Maya',
          activePlaceIds:
            snapshot.activePlaceIds && snapshot.activePlaceIds.length > 0
              ? snapshot.activePlaceIds
              : t.activePlaceIds,
          selectedPlaceId: snapshot.selectedPlaceId || t.selectedPlaceId,
          midpoint: snapshot.midpoint || t.midpoint,
          messages: mergedMessages,
        };
      })
    );
  }, [activeThreadId]);

  // Handle ?code=... (OpenRouter PKCE callback) and ?table=... (Live Shared Table URL)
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
            providerModels: {
              ...prev.providerModels,
              openrouter:
                !prev.providerModels.openrouter ||
                prev.providerModels.openrouter === 'google/gemini-2.5-flash'
                  ? 'openrouter/free'
                  : prev.providerModels.openrouter,
            },
          }));
          openSettings('ai');
          showToast('Connected OpenRouter via OAuth PKCE (free openrouter/free ready).');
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
      const roomId = tablePayload.slug;
      setActiveRoomId(roomId);
      setThreads((prev) =>
        prev.map((t, idx) =>
          idx === 0
            ? {
                ...t,
                title: tablePayload.threadTitle || t.title,
                roomSlug: roomId,
                roomCode: tablePayload.roomCode || t.roomCode,
                partnerJoined: true,
                partnerName: tablePayload.hostName || 'Host',
              }
            : t
        )
      );
      joinSharedRoom(roomId, 'Guest', applyRoomSnapshot);
      showToast(
        `Joined shared table ${tablePayload.roomCode} (${tablePayload.threadTitle}).`
      );
      return () => {
        leaveSharedRoom(roomId);
      };
    }
  }, [showToast, applyRoomSnapshot, openSettings]);

  // Discovered nearby/AI places + saved/passport flags
  const places: Place[] = useMemo(() => {
    const savedSet = new Set(savedPlaceIds);
    const stampSet = new Set(visitedStampIds);
    return customPlaces.map((p) => ({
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
    if (!id) return null;
    return places.find((p) => p.id === id) || null;
  }, [places, activeThread]);

  const updateActiveThread = useCallback(
    (updater: (t: DateThread) => DateThread) => {
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThread.id ? updater(t) : t))
      );
    },
    [activeThread.id]
  );

  // Switch active map area & fetch real nearby dining spots via /api/places + OSM
  const applyLocationSelection = useCallback(
    async (
      loc: ActiveLocationContext,
      silent = false,
      sourceOverride?: 'gps' | 'edge-ip' | 'manual' | 'fallback',
    ) => {
      setActiveLocation(loc);
      setCameraNonce((n) => n + 1);
      if (sourceOverride) {
        setLocationSource(sourceOverride);
        if (sourceOverride === 'manual') {
          setLocationNotice(null);
        }
      }
      setIsLocating(true);
      const newMidpoint = createMidpointAroundArea(loc.lat, loc.lng, loc.label);

      // Move map midpoint right away so MapLibre flies smoothly without waiting
      updateActiveThread((t) => ({
        ...t,
        midpoint: newMidpoint,
      }));

      try {
        const nearby = await fetchNearbyDiningPlaces(loc.lat, loc.lng, loc.label);

        if (nearby.length > 0) {
          setCustomPlaces((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            const additions = nearby.filter((p) => !existing.has(p.id));
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });

          const ids = nearby.map((p) => p.id);

          setDesktopCardHidden(false);
          updateActiveThread((t) => ({
            ...t,
            subtitle: `${loc.label} · ${ids.length} nearby spots`,
            midpoint: newMidpoint,
            activePlaceIds: ids,
            selectedPlaceId: ids[0],
          }));

          if (activeRoomIdRef.current) {
            void syncRoomMapState(activeRoomIdRef.current, {
              activeLocation: loc,
              midpoint: newMidpoint,
              activePlaceIds: ids,
              selectedPlaceId: ids[0],
              places: nearby,
            });
          }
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
    setPinDropMode(false);
    setIsLocating(true);
    try {
      const detected = await detectUserLocation(6000);
      if (detected.source === 'gps') {
        setLocationSource('gps');
        setLocationNotice(`Exact GPS active near ${detected.label}.`);
        await applyLocationSelection(
          {
            label: detected.label,
            city: detected.city,
            lat: detected.lat,
            lng: detected.lng,
          },
          true,
          'gps',
        );
        showToast(`Located near ${detected.label} via GPS.`);
      } else if (detected.source === 'edge-ip') {
        setLocationSource('edge-ip');
        const reasonHint =
          detected.errorReason === 'denied'
            ? 'GPS permission denied — approximate area via IP. Use Drop Pin or search your neighborhood.'
            : detected.errorReason === 'timeout'
              ? 'Browser GPS timed out — approximate area via IP. Use Drop Pin or search for exact street.'
              : 'Device GPS unavailable — approximate area via IP. Use Drop Pin or search for exact street.';
        setLocationNotice(reasonHint);
        await applyLocationSelection(
          {
            label: detected.label,
            city: detected.city,
            lat: detected.lat,
            lng: detected.lng,
          },
          true,
          'edge-ip',
        );
        showToast(
          detected.errorReason === 'denied'
            ? `GPS blocked — centered on ${detected.label} via network. Use Drop Pin or Search to refine.`
            : `GPS unavailable — centered on ${detected.label} via network. Use Drop Pin or Search to refine.`,
        );
      } else {
        setLocationSource('fallback');
        setLocationNotice('GPS unavailable — search any neighborhood or tap Drop Pin.');
        if (detected.errorReason === 'denied') {
          showToast('Location permission denied. Search any area or use Drop Pin.');
        } else if (detected.errorReason === 'timeout') {
          showToast('GPS request timed out. Try Drop Pin or search your area above.');
        } else {
          showToast('Location unavailable on this device. Use Drop Pin or search above.');
        }
      }
    } catch {
      showToast('Could not detect GPS. Search your city above or use Drop Pin.');
    } finally {
      setIsLocating(false);
    }
  }, [applyLocationSelection, showToast]);

  const handleMapLocationPick = useCallback(
    async (lat: number, lng: number) => {
      setPinDropMode(false);
      setIsLocating(true);
      try {
        const rev = await reverseGeocode(lat, lng);
        setLocationNotice(`Exact pin set near ${rev.label}.`);
        await applyLocationSelection(
          {
            label: rev.label,
            city: rev.city,
            lat,
            lng,
          },
          true,
          'manual',
        );
        showToast(`Pinned location near ${rev.label}.`);
      } catch {
        const fallbackLabel = `Pinned (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
        setLocationNotice(`Exact pin set at ${lat.toFixed(3)}, ${lng.toFixed(3)}.`);
        await applyLocationSelection(
          { label: fallbackLabel, city: 'Pinned Area', lat, lng },
          true,
          'manual',
        );
        showToast(`Pinned location at ${lat.toFixed(3)}, ${lng.toFixed(3)}.`);
      } finally {
        setIsLocating(false);
      }
    },
    [applyLocationSelection, showToast],
  );

  // Real auto-location on startup: GPS if already granted, else Cloudflare /api/my-location edge IP
  useEffect(() => {
    if (standaloneInvite) return;
    let mounted = true;
    const initStartupLocation = async () => {
      try {
        const perm = await checkGeolocationPermission();
        if (!mounted) return;
        if (perm === 'granted') {
          const gpsLoc = await detectUserLocation(5000);
          if (mounted && (gpsLoc.source === 'gps' || gpsLoc.source === 'edge-ip')) {
            setLocationSource(gpsLoc.source);
            setLocationNotice(
              gpsLoc.source === 'gps'
                ? `Exact GPS active near ${gpsLoc.label}.`
                : `Approximate area via network (${gpsLoc.label}). Search or Drop Pin for exact street.`,
            );
            await applyLocationSelection(
              {
                label: gpsLoc.label,
                city: gpsLoc.city,
                lat: gpsLoc.lat,
                lng: gpsLoc.lng,
              },
              true,
              gpsLoc.source,
            );
            return;
          }
        }

        const edgeLoc = await detectEdgeLocation();
        if (mounted && edgeLoc) {
          setLocationSource('edge-ip');
          setLocationNotice(
            `Estimated via network (${edgeLoc.label}). Tap Locate Me for GPS or Drop Pin.`,
          );
          await applyLocationSelection(
            {
              label: edgeLoc.label,
              city: edgeLoc.city,
              lat: edgeLoc.lat,
              lng: edgeLoc.lng,
            },
            true,
            'edge-ip',
          );
        } else if (mounted) {
          setLocationSource('fallback');
          setActiveLocation((prev) =>
            prev.label === 'Locating...' ? { ...prev, label: 'Explore Area' } : prev,
          );
        }
      } catch {
        if (mounted) {
          setLocationSource('fallback');
          setActiveLocation((prev) =>
            prev.label === 'Locating...' ? { ...prev, label: 'Explore Area' } : prev,
          );
        }
      }
    };
    void initStartupLocation();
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
      if (activeRoomIdRef.current) {
        void syncRoomMapState(activeRoomIdRef.current, {
          selectedPlaceId: placeId,
        });
      }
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

      if (activeRoomIdRef.current) {
        void pushRoomMessage(activeRoomIdRef.current, userMsg);
      }

      const pastedMatch = detectPastedSocialUrl(trimmed);
      const localPlaces = places.filter(
        (p) => haversineDistanceKm(p, activeLocation) <= 35
      );
      const scopedPlaces = localPlaces.length > 0 ? localPlaces : [];

      // Collect recently shown place IDs so consecutive queries & Surprise Us rotate picks
      const recentAssistantIds = activeThread.messages
        .filter((m) => m.role === 'assistant' && Array.isArray(m.placeIds))
        .slice(-3)
        .flatMap((m) => m.placeIds || []);
      const excludePlaceIds = Array.from(
        new Set([...recentAssistantIds, ...activeThread.activePlaceIds])
      ).slice(0, 12);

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
          selectedPlace: selectedPlace || undefined,
          excludePlaceIds,
          onTraceUpdate: (trace) => setLiveTrace(trace),
        });

        if (result.resolvedLocation) {
          setActiveLocation(result.resolvedLocation);
        }

        if (result.isError) {
          const errAiMsg: ChatMessage = {
            id: `msg-err-${Date.now()}`,
            role: 'assistant',
            senderName: 'You & Me Concierge',
            text: result.replyText,
            timestamp: nowTimeLabel(),
            discoveryTrace: result.trace,
            placeIds: [],
            isError: true,
          };
          updateActiveThread((t) => ({
            ...t,
            updatedAt: 'Just now',
            messages: [...t.messages, errAiMsg],
          }));
          if (activeRoomIdRef.current) {
            void pushRoomMessage(activeRoomIdRef.current, errAiMsg);
          }
          return;
        }

        const knownIds = new Set(places.map((p) => p.id));
        const newlyAdded = result.places.filter((p) => !knownIds.has(p.id));
        if (newlyAdded.length > 0) {
          setCustomPlaces((prev) => [...prev, ...newlyAdded]);
        }

        const resultIds = result.places.map((p) => p.id);
        const areaDisplay = (result.resolvedLocation || activeLocation).label;
        const aiMsg: ChatMessage = {
          id: `msg-ai-${Date.now()}`,
          role: 'assistant',
          senderName: 'You & Me Concierge',
          text: result.replyText,
          timestamp: nowTimeLabel(),
          discoveryTrace: result.trace,
          placeIds: resultIds,
          followUpQuestions: result.followUpQuestions,
        };

        setDesktopCardHidden(false);
        updateActiveThread((t) => {
          const isDefaultTitle = t.title === 'New Food Search' || t.title === 'New Date Idea';
          const autoTitle = trimmed.length > 34 ? `${trimmed.slice(0, 33).trimEnd()}...` : trimmed;
          return {
            ...t,
            title: isDefaultTitle ? autoTitle : t.title,
            subtitle:
              resultIds.length > 0
                ? `${resultIds.length} spots mapped · ${areaDisplay}`
                : t.subtitle,
            updatedAt: 'Just now',
            activePlaceIds: resultIds.length > 0 ? resultIds : t.activePlaceIds,
            selectedPlaceId: resultIds[0] || t.selectedPlaceId,
            midpoint: result.midpoint || t.midpoint,
            messages: [...t.messages, aiMsg],
          };
        });

        if (activeRoomIdRef.current) {
          void pushRoomMessage(activeRoomIdRef.current, aiMsg);
          if (resultIds.length > 0) {
            void syncRoomMapState(activeRoomIdRef.current, {
              activePlaceIds: resultIds,
              selectedPlaceId: resultIds[0],
              places: result.places,
              midpoint: result.midpoint,
              activeLocation: result.resolvedLocation || activeLocation,
            });
          } else {
            void syncRoomMapState(activeRoomIdRef.current, {
              midpoint: result.midpoint,
              activeLocation: result.resolvedLocation || activeLocation,
            });
          }
        }
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `msg-err-${Date.now()}`,
          role: 'assistant',
          senderName: 'You & Me Concierge',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach your AI provider right now. Open AI Settings to check your key or switch to free Live Map Search.',
          timestamp: nowTimeLabel(),
          isError: true,
        };
        updateActiveThread((t) => ({
          ...t,
          messages: [...t.messages, errMsg],
        }));
        if (activeRoomIdRef.current) {
          void pushRoomMessage(activeRoomIdRef.current, errMsg);
        }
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
      activeThread.activePlaceIds,
      places,
      activeLocation,
      selectedPlace,
    ]
  );

  const handleClearChat = useCallback(() => {
    updateActiveThread((t) => ({
      ...t,
      title: 'New Food Search',
      subtitle: `Near ${activeLocation.label}`,
      updatedAt: 'Now',
      messages: [],
    }));
    showToast('Cleared chat history.');
  }, [updateActiveThread, activeLocation.label, showToast]);

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      setThreads((prev) => {
        const remaining = prev.filter((t) => t.id !== threadId);
        if (remaining.length === 0) {
          const fresh = createCleanWelcomeThread(activeLocation.label);
          setActiveThreadId(fresh.id);
          return [fresh];
        }
        if (activeThreadId === threadId) {
          setActiveThreadId(remaining[0].id);
        }
        return remaining;
      });
      showToast('Removed chat.');
    },
    [activeThreadId, activeLocation.label, showToast]
  );

  const handleAskAboutPlace = useCallback(
    (place: Place) => {
      handleSelectPlace(place.id);
      if (viewMode === 'mobile') {
        setIosTab('chat');
        if (iosSheetState === 'peek') setIosSheetState('half');
      }
      const areaHint = place.city || activeLocation.label;
      void executeDiscovery(
        `Tell me about ${place.name}${areaHint ? ` in ${areaHint}` : ''} — what is it known for, what dishes should we order, and what is the vibe like?`
      );
    },
    [handleSelectPlace, viewMode, iosSheetState, executeDiscovery, activeLocation.label]
  );

  const handleNewThread = () => {
    const newId = `thread-${Date.now()}`;
    const localPlaces = places.filter(
      (p) => haversineDistanceKm(p, activeLocation) <= 35
    );
    const localIdSet = new Set(localPlaces.map((p) => p.id));
    const currentLocalIds = activeThread.activePlaceIds.filter((id) =>
      localIdSet.has(id)
    );
    const seededIds =
      currentLocalIds.length > 0
        ? currentLocalIds.slice(0, 4)
        : localPlaces.slice(0, 4).map((p) => p.id);

    const isMidpointLocal =
      activeThread.midpoint &&
      haversineDistanceKm(activeThread.midpoint, activeLocation) <= 20;
    const threadMidpoint = isMidpointLocal
      ? activeThread.midpoint!
      : createMidpointAroundArea(
          activeLocation.lat,
          activeLocation.lng,
          activeLocation.label
        );

    const newThread: DateThread = {
      id: newId,
      title: 'New Food Search',
      subtitle: `Near ${activeLocation.label}`,
      updatedAt: 'Now',
      activePlaceIds: seededIds,
      selectedPlaceId: seededIds[0],
      partnerJoined: false,
      partnerName: 'Maya',
      roomCode: `YNM-${Math.floor(100 + Math.random() * 899)}`,
      roomSlug: `table-${Date.now().toString(36).slice(-4)}`,
      midpoint: threadMidpoint,
      messages: [],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
    setDesktopCardHidden(false);
    setIosDrawerOpen(false);
    showToast(`Started a new search near ${activeLocation.label}.`);

    // If no local places were cached yet for this city, fetch real nearby spots cleanly
    if (seededIds.length === 0) {
      void fetchNearbyDiningPlaces(
        activeLocation.lat,
        activeLocation.lng,
        activeLocation.label
      ).then((nearby) => {
        if (nearby.length === 0) return;
        const ids = nearby.map((p) => p.id);
        setCustomPlaces((prev) => {
          const existing = new Set(prev.map((p) => p.id));
          const additions = nearby.filter((p) => !existing.has(p.id));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
        setThreads((prev) =>
          prev.map((t) =>
            t.id === newId
              ? {
                  ...t,
                  subtitle: `${activeLocation.label} · ${ids.length} nearby spots`,
                  activePlaceIds: ids,
                  selectedPlaceId: ids[0],
                }
              : t
          )
        );
      });
    }
  };

  const handleStartLiveRoom = useCallback(async () => {
    const threadPlaces = places.filter((p) =>
      activeThread.activePlaceIds.includes(p.id)
    );
    const created = await createSharedRoom(
      activeThread,
      threadPlaces.length > 0 ? threadPlaces : places.slice(0, 8),
      activeLocation,
      'You'
    );
    setActiveRoomId(created.roomId);
    setSyncMode(created.syncMode);
    setRoomParticipants(['You']);
    updateActiveThread((t) => ({
      ...t,
      roomSlug: created.roomId,
      roomCode: created.roomCode,
    }));
    joinSharedRoom(created.roomId, 'You', applyRoomSnapshot);
  }, [activeThread, places, activeLocation, updateActiveThread, applyRoomSnapshot]);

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
    if (activeRoomIdRef.current) {
      void pushRoomMessage(activeRoomIdRef.current, rsvpMsg);
    }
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
              onDeleteThread={handleDeleteThread}
              onFocusPlace={handleSelectPlace}
              onOpenSettings={() => openSettings('apps')}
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
                locationSource={locationSource}
                locationNotice={locationNotice}
                pinDropMode={pinDropMode}
                partnerJoined={Boolean(activeThread.partnerJoined)}
                partnerName={activeThread.partnerName || 'Maya'}
                onSelectLocation={(loc) => void applyLocationSelection(loc, false, 'manual')}
                onAutoDetectLocation={() => void handleAutoDetectLocation()}
                onTogglePinDrop={() => setPinDropMode((v) => !v)}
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
                cameraNonce={cameraNonce}
                isLocating={isLocating}
                pinDropMode={pinDropMode}
                onLocateMe={() => void handleAutoDetectLocation()}
                onPickMapLocation={(lat, lng) => void handleMapLocationPick(lat, lng)}
                onCancelPinDrop={() => setPinDropMode(false)}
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
                  onAskAboutPlace={handleAskAboutPlace}
                  onToast={showToast}
                />
              )}
            </section>

            {/* Calm Right Chat */}
            <ChatPane
              messages={activeThread.messages}
              places={places}
              activeProvider={settings.activeProvider}
              activeAreaLabel={activeLocation.label}
              locationSource={locationSource}
              partnerJoined={Boolean(activeThread.partnerJoined)}
              partnerName={activeThread.partnerName || 'Maya'}
              liveTrace={liveTrace}
              isBusy={isBusy}
              onSendPrompt={(text) => void executeDiscovery(text)}
              onRunMixer={handleRunMixer}
              onSurpriseUs={handleSurpriseUs}
              onFocusPlace={handleSelectPlace}
              onOpenInviteTable={() => setInviteTableOpen(true)}
              onOpenAiSettings={() => openSettings('ai')}
              onLocateMe={() => void handleAutoDetectLocation()}
              onTogglePinDrop={() => setPinDropMode((v) => !v)}
              onClearChat={handleClearChat}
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
                  locationSource={locationSource}
                  locationNotice={locationNotice}
                  pinDropMode={pinDropMode}
                  partnerJoined={Boolean(activeThread.partnerJoined)}
                  partnerName={activeThread.partnerName || 'Maya'}
                  isIos={true}
                  onSelectLocation={(loc) => void applyLocationSelection(loc, false, 'manual')}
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
                  cameraNonce={cameraNonce}
                  isLocating={isLocating}
                  pinDropMode={pinDropMode}
                  onLocateMe={() => void handleAutoDetectLocation()}
                  onPickMapLocation={(lat, lng) => void handleMapLocationPick(lat, lng)}
                  onCancelPinDrop={() => setPinDropMode(false)}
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
                          openSettings('apps');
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
                        onAskAboutPlace={handleAskAboutPlace}
                        onToast={showToast}
                      />
                    ) : (
                      <ChatPane
                        messages={activeThread.messages}
                        places={places}
                        activeProvider={settings.activeProvider}
                        activeAreaLabel={activeLocation.label}
                        locationSource={locationSource}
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
                        onOpenAiSettings={() => openSettings('ai')}
                        onLocateMe={() => void handleAutoDetectLocation()}
                        onTogglePinDrop={() => setPinDropMode((v) => !v)}
                        onClearChat={handleClearChat}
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
          initialTab={settingsTab}
          onUpdateSettings={setSettings}
          onSyncModeChange={() => setSyncMode(getSyncMode())}
          onToast={showToast}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {inviteTableOpen && (
        <InviteTableModal
          thread={activeThread}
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
