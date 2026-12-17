/// <reference types="vite/client" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  Crosshair,
  Heart,
  Plus,
  Minus,
  Coffee,
  Soup,
  Utensils,
  Wine,
  Loader2,
  MapPin,
  X,
} from 'lucide-react';
import type { MidpointInfo, Place, ThemeKey } from '../types';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export type MapStyleMode = '3d' | '2d' | 'satellite';

interface MapCanvasProps {
  places: Place[];
  activePlaceIds: string[];
  selectedPlaceId?: string;
  midpoint: MidpointInfo;
  theme: ThemeKey;
  savedOnly: boolean;
  compactIos?: boolean;
  cameraNonce?: number;
  isLocating?: boolean;
  pinDropMode?: boolean;
  onLocateMe?: () => void;
  onPickMapLocation?: (lat: number, lng: number) => void;
  onCancelPinDrop?: () => void;
  onToggleSavedOnly: () => void;
  onSelectPlace: (placeId: string) => void;
}

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const ESRI_SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const PITCH_3D = 42;
const BEARING_3D = -12;

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function getCategoryIconSvg(category: Place['category']): string {
  if (category === 'matcha' || category === 'dessert' || category === 'brunch') {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>';
  }
  if (category === 'ramen') {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"/><path d="M7 21h10"/><path d="M19.5 12 22 6"/><path d="M16.25 3c.27.1.8.53.75 1.36-.06.83-.93 1.2-1 2.02-.05.78.34 1.24.73 1.62"/><path d="M11.25 3c.27.1.8.53.74 1.36-.05.83-.93 1.2-.98 2.02-.06.78.33 1.24.72 1.62"/></svg>';
  }
  if (category === 'rooftop' || category === 'bistro') {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"/></svg>';
  }
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>';
}

function renderFallbackCategoryIcon(category: Place['category']) {
  if (category === 'matcha' || category === 'dessert' || category === 'brunch') {
    return <Coffee size={14} strokeWidth={1.85} />;
  }
  if (category === 'ramen') {
    return <Soup size={14} strokeWidth={1.85} />;
  }
  if (category === 'rooftop' || category === 'bistro') {
    return <Wine size={14} strokeWidth={1.85} />;
  }
  return <Utensils size={14} strokeWidth={1.85} />;
}

type PaintPropKey =
  | 'background-color'
  | 'fill-color'
  | 'fill-outline-color'
  | 'fill-extrusion-color'
  | 'fill-extrusion-opacity'
  | 'line-color'
  | 'line-opacity'
  | 'text-color'
  | 'text-halo-color'
  | 'text-halo-width';

/**
 * Synchronizes OpenFreeMap `liberty` vector layers, 3D building extrusions,
 * Starlit Lavender twilight dark-mode paints, and Esri World Imagery Satellite hybrid mode.
 */
function syncMapStyleAndTheme(
  map: maplibregl.Map,
  theme: ThemeKey,
  mode: MapStyleMode,
  originalPaints: Map<string, unknown>,
  originalVisibilities: Map<string, 'visible' | 'none'>
) {
  const style = map.getStyle();
  if (!style?.layers) return;

  const setPaint = (layerId: string, prop: PaintPropKey, value: string | number | null) => {
    const key = `${layerId}::${prop}`;
    if (!originalPaints.has(key)) {
      try {
        originalPaints.set(key, map.getPaintProperty(layerId, prop));
      } catch {
        originalPaints.set(key, undefined);
      }
    }
    try {
      if (value !== null) {
        map.setPaintProperty(layerId, prop, value);
      } else {
        const orig = originalPaints.get(key);
        if (orig !== undefined && orig !== null) {
          map.setPaintProperty(layerId, prop, orig as string | number);
        }
      }
    } catch {
      // Ignore unsupported property combinations on specific sublayers safely
    }
  };

  // Toggle Esri Satellite base layer
  if (map.getLayer('esri-satellite-layer')) {
    try {
      map.setLayoutProperty(
        'esri-satellite-layer',
        'visibility',
        mode === 'satellite' ? 'visible' : 'none'
      );
    } catch {
      // Ignore
    }
  }

  // Update 3D directional lighting warmth
  try {
    map.setLight({
      anchor: 'viewport',
      color: theme === 'lavender' ? '#F29CB4' : '#FFF8F2',
      intensity: theme === 'lavender' ? 0.38 : 0.28,
      position: [1.25, 210, 35],
    });
  } catch {
    // Ignore if light spec unsupported
  }

  for (const layer of style.layers) {
    if (layer.id === 'esri-satellite-layer' || layer.id === 'couple-path-line') {
      continue;
    }

    if (!originalVisibilities.has(layer.id)) {
      try {
        const vis = map.getLayoutProperty(layer.id, 'visibility');
        originalVisibilities.set(layer.id, vis === 'none' ? 'none' : 'visible');
      } catch {
        originalVisibilities.set(layer.id, 'visible');
      }
    }

    const origVis = originalVisibilities.get(layer.id) || 'visible';
    const id = layer.id.toLowerCase();

    // 1. Layer Visibility for 3D vs 2D vs Hybrid Satellite
    try {
      if (mode === 'satellite') {
        if (
          layer.type === 'background' ||
          layer.type === 'fill' ||
          layer.type === 'fill-extrusion'
        ) {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
        } else {
          map.setLayoutProperty(layer.id, 'visibility', origVis);
        }
      } else if (mode === '2d' && layer.type === 'fill-extrusion') {
        map.setLayoutProperty(layer.id, 'visibility', 'none');
      } else {
        map.setLayoutProperty(layer.id, 'visibility', origVis);
      }
    } catch {
      // Ignore layout visibility errors
    }

    // 2. Hybrid Satellite Overlay Paints (crisp white labels + subtle road guides over aerial imagery)
    if (mode === 'satellite') {
      if (layer.type === 'symbol') {
        setPaint(layer.id, 'text-color', '#FFFFFF');
        setPaint(layer.id, 'text-halo-color', '#16111F');
        setPaint(layer.id, 'text-halo-width', 2);
      } else if (layer.type === 'line') {
        if (id.includes('casing')) {
          setPaint(layer.id, 'line-opacity', 0.18);
          setPaint(layer.id, 'line-color', '#16111F');
        } else {
          setPaint(layer.id, 'line-opacity', 0.42);
          setPaint(layer.id, 'line-color', '#FFFFFF');
        }
      }
      continue;
    }

    // Restore line-opacity when leaving satellite mode
    if (layer.type === 'line') {
      setPaint(layer.id, 'line-opacity', null);
    }

    // 3. Vector Mode Theme Paints (Starlit Lavender dark vs Blush Patisserie / Peach Milk light)
    if (theme === 'lavender') {
      if (layer.type === 'background') {
        setPaint(layer.id, 'background-color', '#251D36');
      } else if (layer.type === 'fill-extrusion') {
        setPaint(layer.id, 'fill-extrusion-color', '#3A2D54');
        setPaint(layer.id, 'fill-extrusion-opacity', 0.88);
      } else if (layer.type === 'fill') {
        const isWater = id.includes('water');
        const isGreen =
          id.includes('park') ||
          id.includes('green') ||
          id.includes('grass') ||
          id.includes('wood') ||
          id.includes('landcover') ||
          id.includes('landuse');
        if (isWater) {
          setPaint(layer.id, 'fill-color', '#283A5E');
          setPaint(layer.id, 'fill-outline-color', '#283A5E');
        } else if (isGreen) {
          setPaint(layer.id, 'fill-color', '#273D40');
          setPaint(layer.id, 'fill-outline-color', '#273D40');
        } else if (id.includes('building')) {
          setPaint(layer.id, 'fill-color', '#2E2442');
          setPaint(layer.id, 'fill-outline-color', '#352A4B');
        } else {
          setPaint(layer.id, 'fill-color', '#29203C');
          setPaint(layer.id, 'fill-outline-color', '#352A4B');
        }
      } else if (layer.type === 'line') {
        if (id.includes('casing')) {
          setPaint(layer.id, 'line-color', '#211930');
        } else if (id.includes('water')) {
          setPaint(layer.id, 'line-color', '#2B3F66');
        } else if (
          id.includes('motorway') ||
          id.includes('trunk') ||
          id.includes('primary') ||
          id.includes('secondary') ||
          id.includes('major')
        ) {
          setPaint(layer.id, 'line-color', '#4D3D6B');
        } else if (
          id.includes('road') ||
          id.includes('street') ||
          id.includes('highway') ||
          id.includes('transportation') ||
          id.includes('bridge') ||
          id.includes('minor') ||
          id.includes('service') ||
          id.includes('path')
        ) {
          setPaint(layer.id, 'line-color', '#382C50');
        } else if (id.includes('boundary') || id.includes('admin')) {
          setPaint(layer.id, 'line-color', '#4A3B66');
        } else {
          setPaint(layer.id, 'line-color', '#33284A');
        }
      } else if (layer.type === 'symbol') {
        setPaint(layer.id, 'text-color', '#EAE0F5');
        setPaint(layer.id, 'text-halo-color', '#1F172D');
        setPaint(layer.id, 'text-halo-width', 1.8);
      }
    } else {
      // Blush Patisserie & Peach Milk & Honey: restore clean `liberty` vector paints + warm 3D buildings
      if (layer.type === 'background') {
        setPaint(
          layer.id,
          'background-color',
          theme === 'peach' ? '#FFF8F0' : '#FFF7F4'
        );
      } else if (layer.type === 'fill-extrusion') {
        setPaint(
          layer.id,
          'fill-extrusion-color',
          theme === 'peach' ? '#EFE0CF' : '#F0E0DD'
        );
        setPaint(layer.id, 'fill-extrusion-opacity', 0.85);
      } else if (layer.type === 'fill') {
        setPaint(layer.id, 'fill-color', null);
        setPaint(layer.id, 'fill-outline-color', null);
      } else if (layer.type === 'line') {
        setPaint(layer.id, 'line-color', null);
      } else if (layer.type === 'symbol') {
        setPaint(layer.id, 'text-color', null);
        setPaint(layer.id, 'text-halo-color', null);
        setPaint(layer.id, 'text-halo-width', null);
      }
    }
  }

  if (map.getLayer('couple-path-line')) {
    try {
      map.setPaintProperty(
        'couple-path-line',
        'line-color',
        mode === 'satellite'
          ? '#FF8FA8'
          : theme === 'lavender'
            ? '#F29CB4'
            : theme === 'peach'
              ? '#E07464'
              : '#DF6C88'
      );
    } catch {
      // Ignore
    }
  }
}

const DESKTOP_FALLBACK_POS: Record<string, { x: number; y: number }> = {
  'matcha-kissa-nori': { x: 31, y: 27 },
  'menya-tsuki-ramen': { x: 54, y: 24 },
  'siam-and-nonna': { x: 64, y: 52 },
  'lantern-terrace': { x: 80, y: 37 },
  'atelier-sucre-parfait': { x: 70, y: 23 },
  'trattoria-fiori': { x: 75, y: 47 },
  'yozora-yuzu-ramen': { x: 24, y: 46 },
  'maison-soleil-brunch': { x: 42, y: 28 },
};

const IOS_FALLBACK_POS: Record<string, { x: number; y: number }> = {
  'matcha-kissa-nori': { x: 28, y: 23 },
  'menya-tsuki-ramen': { x: 68, y: 23 },
  'siam-and-nonna': { x: 48, y: 42 },
  'lantern-terrace': { x: 68, y: 40 },
  'atelier-sucre-parfait': { x: 67, y: 24 },
  'trattoria-fiori': { x: 68, y: 42 },
  'yozora-yuzu-ramen': { x: 26, y: 40 },
  'maison-soleil-brunch': { x: 28, y: 24 },
};

export const MapCanvas: React.FC<MapCanvasProps> = ({
  places,
  activePlaceIds,
  selectedPlaceId,
  midpoint,
  theme,
  savedOnly,
  compactIos = false,
  cameraNonce = 0,
  isLocating = false,
  pinDropMode = false,
  onLocateMe,
  onPickMapLocation,
  onCancelPinDrop,
  onToggleSavedOnly,
  onSelectPlace,
}) => {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const originalPaintsRef = useRef<Map<string, unknown>>(new Map());
  const originalVisRef = useRef<Map<string, 'visible' | 'none'>>(new Map());

  const [mapStyleMode, setMapStyleMode] = useState<MapStyleMode>('3d');
  const mapStyleModeRef = useRef<MapStyleMode>('3d');
  const lastCameraGroupRef = useRef<string>('');
  const latestMidpointRef = useRef<MidpointInfo>(midpoint);
  const pinDropModeRef = useRef<boolean>(pinDropMode);
  const onPickMapLocationRef = useRef(onPickMapLocation);
  mapStyleModeRef.current = mapStyleMode;
  latestMidpointRef.current = midpoint;
  pinDropModeRef.current = pinDropMode;
  onPickMapLocationRef.current = onPickMapLocation;

  const [useFallback, setUseFallback] = useState<boolean>(() => !detectWebGLSupport());
  const [mapLoaded, setMapLoaded] = useState(false);
  const [fallbackScale, setFallbackScale] = useState(1);

  const visiblePlaces = useMemo(() => {
    const activeSet = new Set(activePlaceIds);
    return places.filter((p) => {
      if (savedOnly) return Boolean(p.saved);
      if (activeSet.size === 0) return false;
      return activeSet.has(p.id);
    });
  }, [places, activePlaceIds, savedOnly]);

  const visiblePlacesKey = useMemo(
    () =>
      visiblePlaces
        .map((p) => `${p.id}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)
        .join('|'),
    [visiblePlaces]
  );

  const defaultZoom = compactIos ? 14.4 : 15.1;

  useEffect(() => {
    if (useFallback || !mapHostRef.current) return;

    let map: maplibregl.Map | null = null;
    let disposed = false;
    let loaded = false;
    const camPadding = compactIos
      ? { top: 88, bottom: 370, left: 36, right: 36 }
      : { top: 76, bottom: 250, left: 40, right: 56 };

    const loadGuardTimer = window.setTimeout(() => {
      if (!loaded && !disposed) {
        setUseFallback(true);
      }
    }, 2500);

    try {
      const initialMid = latestMidpointRef.current;
      map = new maplibregl.Map({
        container: mapHostRef.current,
        style: OPENFREEMAP_LIBERTY_STYLE,
        center: [initialMid.lng, initialMid.lat],
        zoom: defaultZoom,
        pitch: mapStyleModeRef.current === '3d' ? PITCH_3D : 0,
        bearing: mapStyleModeRef.current === '3d' ? BEARING_3D : 0,
        maxPitch: 65,
        attributionControl: false,
      });

      if (!compactIos) {
        map.addControl(
          new maplibregl.AttributionControl({ compact: true }),
          'bottom-right'
        );
      }

      let tileErrorCount = 0;
      map.on('error', () => {
        // Only trigger offline fallback before initial style load
        if (!loaded) {
          tileErrorCount += 1;
          if (tileErrorCount >= 3 && !disposed) {
            window.clearTimeout(loadGuardTimer);
            setUseFallback(true);
          }
        }
      });

      map.on('load', () => {
        if (disposed || !map) return;
        loaded = true;
        window.clearTimeout(loadGuardTimer);
        setMapLoaded(true);
        map.setPadding(camPadding);

        const layers = map.getStyle()?.layers || [];

        // Ensure 3D extruded buildings appear crisply at neighborhood zooms (13+)
        for (const lyr of layers) {
          if (lyr.type === 'fill-extrusion') {
            try {
              map.setLayerZoomRange(lyr.id, 13, 24);
            } catch {
              // Ignore
            }
          }
        }

        // Insert Esri World Imagery raster layer below vector road/label layers
        if (!map.getSource('esri-satellite')) {
          map.addSource('esri-satellite', {
            type: 'raster',
            tiles: [ESRI_SATELLITE_TILES],
            tileSize: 256,
            maxzoom: 19,
            attribution: 'Tiles &copy; Esri',
          });

          const firstOverlayLayer = layers.find(
            (l) => l.type === 'line' || l.type === 'symbol'
          );
          map.addLayer(
            {
              id: 'esri-satellite-layer',
              type: 'raster',
              source: 'esri-satellite',
              layout: { visibility: 'none' },
              paint: { 'raster-opacity': 1 },
            },
            firstOverlayLayer?.id
          );
        }

        // Add dashed couple walking path GeoJSON
        const routeData: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: [
                  [midpoint.personA.lng, midpoint.personA.lat],
                  [midpoint.lng, midpoint.lat],
                  [midpoint.personB.lng, midpoint.personB.lat],
                ],
              },
            },
          ],
        };

        if (!map.getSource('couple-path')) {
          map.addSource('couple-path', { type: 'geojson', data: routeData });
          map.addLayer({
            id: 'couple-path-line',
            type: 'line',
            source: 'couple-path',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#DF6C88',
              'line-width': 3,
              'line-dasharray': [2.5, 2.5],
              'line-opacity': 0.85,
            },
          });
        }

        syncMapStyleAndTheme(
          map,
          theme,
          mapStyleModeRef.current,
          originalPaintsRef.current,
          originalVisRef.current
        );
      });

      map.on('click', (ev) => {
        if (pinDropModeRef.current && onPickMapLocationRef.current) {
          onPickMapLocationRef.current(
            Number(ev.lngLat.lat.toFixed(6)),
            Number(ev.lngLat.lng.toFixed(6)),
          );
        }
      });

      mapRef.current = map;
    } catch {
      window.clearTimeout(loadGuardTimer);
      setUseFallback(true);
    }

    return () => {
      disposed = true;
      window.clearTimeout(loadGuardTimer);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      originalPaintsRef.current.clear();
      originalVisRef.current.clear();
      if (map) map.remove();
      mapRef.current = null;
      setMapLoaded(false);
    };
  }, [useFallback, compactIos]);

  // Sync paints, 3D building visibility, and Satellite hybrid layers when theme or mode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || useFallback) return;
    syncMapStyleAndTheme(
      map,
      theme,
      mapStyleMode,
      originalPaintsRef.current,
      originalVisRef.current
    );
  }, [theme, mapStyleMode, mapLoaded, useFallback]);

  const handleModeSwitch = (nextMode: MapStyleMode) => {
    setMapStyleMode(nextMode);
    const map = mapRef.current;
    if (map && !useFallback) {
      map.easeTo({
        pitch: nextMode === '3d' ? PITCH_3D : 0,
        bearing: nextMode === '3d' ? BEARING_3D : 0,
        duration: 550,
        essential: true,
      });
    }
  };

  // Update GeoJSON couple path & smoothly reframe camera when midpoint or visible places change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || useFallback) return;
    const src = map.getSource('couple-path') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: [
                [midpoint.personA.lng, midpoint.personA.lat],
                [midpoint.lng, midpoint.lat],
                [midpoint.personB.lng, midpoint.personB.lat],
              ],
            },
          },
        ],
      });
    }

    const groupKey = `${midpoint.lat.toFixed(4)},${midpoint.lng.toFixed(4)}|${visiblePlacesKey}|${cameraNonce}`;
    lastCameraGroupRef.current = groupKey;

    const is3d = mapStyleModeRef.current === '3d';
    const camPadding = compactIos
      ? { top: 88, bottom: 370, left: 36, right: 36 }
      : { top: 76, bottom: 250, left: 40, right: 56 };

    const nearbyVisible = visiblePlaces.filter(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        Math.hypot(p.lat - midpoint.lat, p.lng - midpoint.lng) < 0.35
    );

    if (nearbyVisible.length >= 2) {
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend([midpoint.lng, midpoint.lat]);
      for (const p of nearbyVisible) {
        bounds.extend([p.lng, p.lat]);
      }
      map.fitBounds(bounds, {
        padding: camPadding,
        maxZoom: compactIos ? 14.6 : 15.2,
        pitch: is3d ? PITCH_3D : 0,
        bearing: is3d ? BEARING_3D : 0,
        duration: 750,
        essential: true,
      });
    } else {
      const focusTarget = nearbyVisible[0];
      map.flyTo({
        center: focusTarget
          ? [focusTarget.lng, focusTarget.lat]
          : [midpoint.lng, midpoint.lat],
        zoom: defaultZoom,
        pitch: is3d ? PITCH_3D : 0,
        bearing: is3d ? BEARING_3D : 0,
        padding: camPadding,
        duration: 750,
        essential: true,
      });
    }
  }, [midpoint.lat, midpoint.lng, visiblePlacesKey, cameraNonce, mapLoaded, useFallback, compactIos, defaultZoom]);

  // Sync HTML markers with clean teardown (zero ghost pins)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || useFallback) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (mapHostRef.current) {
      mapHostRef.current
        .querySelectorAll('.maplibregl-marker')
        .forEach((el) => el.remove());
    }

    const midEl = document.createElement('div');
    midEl.className = 'ym-midpoint';
    midEl.innerHTML =
      '<span class="ym-midpoint-halo"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></span>' +
      `<span class="ym-midpoint-tag tabular">${midpoint.label} · ${midpoint.walkMins} min</span>`;
    const midMarker = new maplibregl.Marker({ element: midEl, anchor: 'center' })
      .setLngLat([midpoint.lng, midpoint.lat])
      .addTo(map);
    markersRef.current.push(midMarker);

    visiblePlaces.forEach((place, idx) => {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return;
      const isSelected = place.id === selectedPlaceId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ym-pin-btn${isSelected ? ' is-selected' : ''}`;
      btn.style.animationDelay = `${idx * 60}ms`;
      btn.setAttribute(
        'aria-label',
        place.hasRealRating && place.rating > 0
          ? `${place.name}, rated ${place.rating}`
          : place.name,
      );

      const rawShort = place.name.split(' ').slice(0, 3).join(' ');
      const shortName = rawShort.length > 18 ? `${rawShort.slice(0, 17).trimEnd()}...` : rawShort;
      const label =
        place.hasRealRating && place.rating > 0
          ? isSelected
            ? `${place.rating.toFixed(1)} · ${shortName}`
            : `${place.rating.toFixed(1)}`
          : shortName;
      const matchBadge =
        place.hasRealRating && place.matchScore > 0
          ? `<span class="ym-pin-match tabular">${place.matchScore}%</span>`
          : '';

      btn.innerHTML =
        `<span class="ym-pin-capsule tabular">${getCategoryIconSvg(place.category)}<span>${label}</span>${matchBadge}</span>` +
        '<span class="ym-pin-pointer" aria-hidden="true"></span>';

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectPlace(place.id);
      });

      const marker = new maplibregl.Marker({ element: btn, anchor: 'bottom' })
        .setLngLat([place.lng, place.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [visiblePlaces, selectedPlaceId, midpoint, useFallback, mapLoaded, theme, onSelectPlace]);

  // Smooth flyTo when user picks a specific place within the current view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || useFallback || !selectedPlaceId) return;
    const currentGroupKey = `${midpoint.lat.toFixed(4)},${midpoint.lng.toFixed(4)}|${visiblePlacesKey}|${cameraNonce}`;
    if (lastCameraGroupRef.current !== currentGroupKey) {
      return;
    }
    const target =
      visiblePlaces.find((p) => p.id === selectedPlaceId) ||
      places.find((p) => p.id === selectedPlaceId);
    if (!target || !Number.isFinite(target.lat) || !Number.isFinite(target.lng)) return;
    const is3d = mapStyleModeRef.current === '3d';
    map.flyTo({
      center: [target.lng, target.lat],
      zoom: compactIos ? 14.7 : 15.4,
      pitch: is3d ? PITCH_3D : 0,
      bearing: is3d ? BEARING_3D : 0,
      padding: compactIos
        ? { top: 88, bottom: 370, left: 36, right: 36 }
        : { top: 76, bottom: 250, left: 40, right: 56 },
      duration: 650,
      essential: true,
    });
  }, [selectedPlaceId, mapLoaded, useFallback, compactIos]);

  const handleRecenter = () => {
    if (mapRef.current && !useFallback) {
      const is3d = mapStyleMode === '3d';
      mapRef.current.flyTo({
        center: [midpoint.lng, midpoint.lat],
        zoom: defaultZoom,
        pitch: is3d ? PITCH_3D : 0,
        bearing: is3d ? BEARING_3D : 0,
        padding: compactIos
          ? { top: 88, bottom: 370, left: 36, right: 36 }
          : { top: 76, bottom: 250, left: 40, right: 56 },
        duration: 600,
      });
    } else {
      setFallbackScale(1);
    }
  };

  const handleZoomDelta = (delta: number) => {
    if (mapRef.current && !useFallback) {
      mapRef.current.easeTo({
        zoom: mapRef.current.getZoom() + delta,
        duration: 280,
      });
    } else {
      setFallbackScale((s) => Math.min(1.35, Math.max(0.85, Number((s + delta * 0.1).toFixed(2)))));
    }
  };

  return (
    <div className="map-container-wrap">
      {/* Unobtrusive Right-Edge Map HUD (3D | 2D | Sat + Zoom + Recenter/Saved) */}
      <div className={`map-corner-tools${compactIos ? ' is-ios' : ''}`}>
        <div className="map-mode-pill" role="group" aria-label="Map view mode">
          {(
            [
              ['3d', '3D'],
              ['2d', '2D'],
              ['satellite', 'Sat'],
            ] as [MapStyleMode, string][]
          ).map(([modeKey, label]) => (
            <button
              key={modeKey}
              type="button"
              className={`map-mode-btn${mapStyleMode === modeKey ? ' is-active' : ''}`}
              aria-pressed={mapStyleMode === modeKey}
              onClick={() => handleModeSwitch(modeKey)}
            >
              {label}
            </button>
          ))}
        </div>

        {!compactIos && (
          <>
            <div className="map-zoom-stack" role="group" aria-label="Map zoom controls">
              <button
                type="button"
                className="map-zoom-btn"
                onClick={() => handleZoomDelta(0.8)}
                title="Zoom in"
                aria-label="Zoom in"
              >
                <Plus size={16} strokeWidth={2} />
              </button>
              <button
                type="button"
                className="map-zoom-btn"
                onClick={() => handleZoomDelta(-0.8)}
                title="Zoom out"
                aria-label="Zoom out"
              >
                <Minus size={16} strokeWidth={2} />
              </button>
            </div>

            <button
              type="button"
              className="map-tool-btn"
              disabled={isLocating}
              onClick={() => (onLocateMe ? onLocateMe() : handleRecenter())}
              title="Locate Me (GPS)"
              aria-label="Locate Me (GPS)"
            >
              {isLocating ? (
                <Loader2 size={16} strokeWidth={2} className="spin-icon" />
              ) : (
                <Crosshair size={16} strokeWidth={1.85} />
              )}
            </button>

            <button
              type="button"
              className={`map-tool-btn${savedOnly ? ' is-active' : ''}`}
              aria-pressed={savedOnly}
              onClick={onToggleSavedOnly}
              title="Filter Saved Together spots"
              aria-label="Filter Saved Together spots"
            >
              <Heart size={16} strokeWidth={1.85} fill={savedOnly ? 'currentColor' : 'none'} />
            </button>
          </>
        )}
      </div>

      {pinDropMode && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: compactIos ? 94 : 68,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 18,
            background: 'var(--bg-elevated)',
            border: '1.5px solid var(--accent)',
            boxShadow: 'var(--shadow-float)',
            borderRadius: 999,
            padding: '7px 10px 7px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            fontSize: 13.5,
            fontWeight: 700,
            color: 'var(--ink-primary)',
            whiteSpace: 'nowrap',
            maxWidth: 'calc(100% - 140px)',
          }}
        >
          <MapPin size={15} strokeWidth={2.1} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>Tap map to set your pin</span>
          {onCancelPinDrop && (
            <button
              type="button"
              className="btn-soft"
              style={{ height: 26, padding: '0 9px', fontSize: 12.5 }}
              onClick={onCancelPinDrop}
            >
              <X size={13} strokeWidth={2} />
              <span>Cancel</span>
            </button>
          )}
        </div>
      )}

      {!useFallback && (
        <div
          ref={mapHostRef}
          className={`maplibre-host${mapStyleMode === 'satellite' ? ' is-satellite' : ''}`}
          style={pinDropMode ? { cursor: 'crosshair' } : undefined}
        />
      )}

      {useFallback && (
        <div
          className="fallback-map-layer"
          style={{
            background:
              mapStyleMode === 'satellite' ? '#1E2A2B' : 'var(--cart-land)',
            ...(pinDropMode ? { cursor: 'crosshair' } : {}),
          }}
          onClick={() => {
            if (pinDropMode && onPickMapLocation) {
              onPickMapLocation(midpoint.lat, midpoint.lng);
            }
          }}
        >
          <svg
            className="fallback-map-svg"
            viewBox="0 0 960 680"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            style={{
              transform:
                mapStyleMode === '3d'
                  ? `perspective(900px) rotateX(14deg) scale(${fallbackScale * 1.05})`
                  : `scale(${fallbackScale})`,
              transition: 'transform 0.45s var(--ease-out)',
            }}
          >
            <rect
              width="960"
              height="680"
              fill={mapStyleMode === 'satellite' ? '#1E2B2E' : 'var(--cart-land)'}
            />
            <g fill={mapStyleMode === 'satellite' ? '#26383A' : 'var(--cart-parcel)'}>
              <rect x="70" y="54" width="120" height="74" rx="12" />
              <rect x="220" y="52" width="132" height="78" rx="12" />
              <rect x="524" y="64" width="126" height="78" rx="12" />
              <rect x="224" y="184" width="118" height="86" rx="12" />
              <rect x="534" y="186" width="116" height="82" rx="12" />
              <rect x="540" y="320" width="118" height="84" rx="12" />
            </g>
            <path
              d="M28 152 C64 128, 152 132, 184 182 C202 224, 174 276, 118 286 C56 296, 18 242, 28 152 Z"
              fill={mapStyleMode === 'satellite' ? '#233D32' : 'var(--cart-park)'}
            />
            <path
              d="M684 426 C748 394, 854 406, 902 464 C934 516, 906 604, 824 624 C746 638, 672 588, 666 512 Z"
              fill={mapStyleMode === 'satellite' ? '#233D32' : 'var(--cart-park)'}
            />
            <path
              d="M-30 472 C110 426, 224 468, 356 416 C486 364, 558 278, 704 268 C816 260, 892 288, 990 256"
              fill="none"
              stroke={mapStyleMode === 'satellite' ? '#1A364F' : 'var(--cart-water)'}
              strokeWidth="42"
              strokeLinecap="round"
            />
            <g fill="none" stroke="var(--cart-road-casing)" strokeWidth="14" strokeLinecap="round" opacity={mapStyleMode === 'satellite' ? 0.35 : 1}>
              <path d="M0 162 Q320 168 640 156 T960 164" />
              <path d="M196 0 Q208 320 194 680" />
              <path d="M502 0 Q494 310 518 680" />
              <path d="M660 0 Q654 310 668 680" />
            </g>
            <g fill="none" stroke="var(--cart-road)" strokeWidth="10" strokeLinecap="round" opacity={mapStyleMode === 'satellite' ? 0.5 : 1}>
              <path d="M0 162 Q320 168 640 156 T960 164" />
              <path d="M196 0 Q208 320 194 680" />
              <path d="M502 0 Q494 310 518 680" />
              <path d="M660 0 Q654 310 668 680" />
            </g>
            <g fill="var(--cart-sakura)">
              <circle cx="242" cy="422" r="10" />
              <circle cx="384" cy="368" r="11" />
              <circle cx="438" cy="340" r="9" />
              <circle cx="566" cy="272" r="10" />
              <circle cx="628" cy="244" r="9" />
            </g>
            <path
              d={
                compactIos
                  ? 'M356 194 Q418 176 480 190 Q542 204 604 194'
                  : 'M254 176 Q348 214 446 278 Q506 312 560 286'
              }
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeDasharray="5 6"
              strokeLinecap="round"
              opacity="0.78"
            />
          </svg>

          <div className="fallback-pins-layer">
            <div
              className="ym-midpoint is-fallback"
              style={{
                left: compactIos ? '50%' : '45%',
                top: compactIos ? '28%' : '40%',
              }}
            >
              <span className="ym-midpoint-halo">
                <Heart size={13} fill="currentColor" strokeWidth={1.5} />
              </span>
              <span className="ym-midpoint-tag tabular">
                {midpoint.label} · {midpoint.walkMins} min
              </span>
            </div>

            {visiblePlaces.map((place, idx) => {
              const isSelected = place.id === selectedPlaceId;
              const coords = (compactIos ? IOS_FALLBACK_POS : DESKTOP_FALLBACK_POS)[
                place.id
              ] || {
                x: compactIos ? 28 + (idx % 3) * 19 : 28 + (idx % 4) * 15,
                y: compactIos ? 24 + (idx % 2) * 18 : 26 + (idx % 2) * 20,
              };
              const rawShort = place.name.split(' ').slice(0, 3).join(' ');
              const shortName = rawShort.length > 18 ? `${rawShort.slice(0, 17).trimEnd()}...` : rawShort;
              const fallbackLabel =
                place.hasRealRating && place.rating > 0
                  ? isSelected
                    ? `${place.rating.toFixed(1)} · ${shortName}`
                    : place.rating.toFixed(1)
                  : shortName;
              return (
                <button
                  key={place.id}
                  type="button"
                  className={`ym-pin-btn is-fallback${isSelected ? ' is-selected' : ''}`}
                  style={{
                    left: `${coords.x}%`,
                    top: `${coords.y}%`,
                    animationDelay: `${idx * 60}ms`,
                  }}
                  onClick={() => onSelectPlace(place.id)}
                >
                  <span className="ym-pin-capsule tabular">
                    {renderFallbackCategoryIcon(place.category)}
                    <span>{fallbackLabel}</span>
                    {place.hasRealRating && place.matchScore > 0 && (
                      <span className="ym-pin-match tabular">{place.matchScore}%</span>
                    )}
                  </span>
                  <span className="ym-pin-pointer" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
