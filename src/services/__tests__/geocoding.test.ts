import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeMidpoint,
  createMidpointAroundArea,
  detectEdgeLocation,
  estimateWalkMins,
  geocodeLocation,
  haversineDistanceKm,
  searchLocations,
} from '../geocoding';

describe('geocoding service', () => {
  afterEach(() => {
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
});
