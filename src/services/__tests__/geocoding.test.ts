import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeMidpoint,
  createMidpointAroundArea,
  detectEdgeLocation,
  detectUserLocation,
  estimateWalkMins,
  geocodeLocation,
  haversineDistanceKm,
  searchLocations,
} from '../geocoding';

describe('geocoding service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('computes accurate Haversine distances in kilometers', () => {
    const nakameguro = { lat: 35.6443, lng: 139.6991 };
    const shibuya = { lat: 35.658, lng: 139.7016 };

    expect(haversineDistanceKm(nakameguro, nakameguro)).toBe(0);

    const dist = haversineDistanceKm(nakameguro, shibuya);
    expect(dist).toBeGreaterThan(1.4);
    expect(dist).toBeLessThan(1.7);
  });

  it('estimates realistic walking minutes with a 3-minute floor', () => {
    expect(estimateWalkMins(0)).toBe(3);
    expect(estimateWalkMins(0.05)).toBe(3);

    const minsFor1Km = estimateWalkMins(1.0);
    expect(minsFor1Km).toBeGreaterThanOrEqual(14);
    expect(minsFor1Km).toBeLessThanOrEqual(17);
  });

  it('computes spherical geographic midpoint between two people', () => {
    const personA = { label: 'You', lat: 35.6431, lng: 139.6962 };
    const personB = { label: 'Maya', lat: 35.6479, lng: 139.7082 };

    const midpoint = computeMidpoint(personA, personB, 'Halfway for us');

    expect(midpoint.label).toBe('Halfway for us');
    expect(midpoint.lat).toBeCloseTo(35.6455, 3);
    expect(midpoint.lng).toBeCloseTo(139.7022, 3);
    expect(midpoint.walkMins).toBeGreaterThanOrEqual(3);
    expect(midpoint.personA.label).toBe('You');
    expect(midpoint.personB.label).toBe('Maya');
  });

  it('builds a localized midpoint around a searched area', () => {
    const mid = createMidpointAroundArea(
      1.286,
      103.8327,
      'Tiong Bahru, Singapore',
    );
    expect(mid.label).toBe('Halfway · Tiong Bahru');
    expect(mid.lat).toBeCloseTo(1.286, 2);
    expect(mid.lng).toBeCloseTo(103.8327, 2);
  });

  it('falls back cleanly to offline neighborhood lookup when network is unavailable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const sgResults = await searchLocations('Singapore');
    expect(sgResults.length).toBe(1);
    expect(sgResults[0].city).toBe('Singapore');
    expect(sgResults[0].source).toBe('fallback');
    expect(sgResults[0].lat).toBeCloseTo(1.286, 2);

    const kl = await geocodeLocation('Kuala Lumpur');
    expect(kl).not.toBeNull();
    expect(kl?.city).toBe('Kuala Lumpur');
    expect(kl?.source).toBe('fallback');
  });

  it('safely returns null from detectEdgeLocation when outside browser window', async () => {
    const edge = await detectEdgeLocation();
    expect(edge).toBeNull();
  });

  it('never hangs when browser geolocation suppresses callbacks and falls back cleanly', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: vi.fn(),
      },
    });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const detected = await detectUserLocation(50);
    expect(detected.errorReason).toBe('timeout');
    expect(detected.source).toBe('fallback');
    expect(Number.isFinite(detected.lat)).toBe(true);
  });

  it('returns gps location when browser geolocation succeeds', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (success: PositionCallback) => {
          success({
            coords: {
              latitude: 4.5991,
              longitude: 101.0739,
              accuracy: 12,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          } as GeolocationPosition);
        },
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [
            {
              properties: {
                name: 'Ipoh',
                city: 'Ipoh',
                country: 'Malaysia',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const detected = await detectUserLocation(100);
    expect(detected.source).toBe('gps');
    expect(detected.lat).toBeCloseTo(4.5991, 3);
    expect(detected.lng).toBeCloseTo(101.0739, 3);
    expect(detected.label).toContain('Ipoh');
  });
});
