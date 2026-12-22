import { afterEach, describe, expect, it } from 'vitest';
import type { PolaroidMemory } from '../../types';
import {
  buildEsriAerialTileUrl,
  buildPrivacySafePolaroidSummary,
  buildPrivacySafeStubSummary,
  clearPolaroidFallbackStore,
  deletePolaroidMemory,
  loadPolaroidMemories,
  savePolaroidMemory,
} from '../photoVault';

const SAMPLE_MEMORY_A: PolaroidMemory = {
  id: 'mem-1',
  venueName: 'Matcha Kissa Nori',
  neighborhood: 'Nakameguro Canal',
  city: 'Tokyo',
  lat: 35.645812,
  lng: 139.697634,
  dateISO: '2026-12-18',
  deck: 'cozy-15',
  plotTwist: 'Dessert Comes First',
  youNote: 'Best warm strawberry daifuku by the window',
  partnerNote: 'Still laughing at the tiny whisk tutorial',
  youName: 'Ryan',
  partnerName: 'Maya',
  walkMinsYou: 9,
  walkMinsPartner: 10,
  rankScore: 95,
  bingoTags: ['halfway-match', 'dessert-first'],
  createdAt: 1700000100000,
};

const SAMPLE_MEMORY_B: PolaroidMemory = {
  ...SAMPLE_MEMORY_A,
  id: 'mem-2',
  venueName: 'Lantern Rooftop Bistro',
  neighborhood: 'Ebisu Gardens',
  rankScore: 99,
  createdAt: 1700000200000,
};

describe('photoVault service', () => {
  afterEach(() => {
    clearPolaroidFallbackStore();
  });

  it('saves, loads (newest-first and canon-ranked), and deletes Polaroid memories via fallback store', async () => {
    await savePolaroidMemory(SAMPLE_MEMORY_A);
    await savePolaroidMemory(SAMPLE_MEMORY_B);

    const newest = await loadPolaroidMemories('newest');
    expect(newest.map((m) => m.id)).toEqual(['mem-2', 'mem-1']);

    const canon = await loadPolaroidMemories('canon');
    expect(canon.map((m) => m.id)).toEqual(['mem-2', 'mem-1']);

    await deletePolaroidMemory('mem-2');
    const remaining = await loadPolaroidMemories();
    expect(remaining.map((m) => m.id)).toEqual(['mem-1']);
  });

  it('generates valid $0 Esri World Imagery aerial tile URLs', () => {
    const url = buildEsriAerialTileUrl(35.6458, 139.6976, 16);
    expect(url).toMatch(
      /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/16\/\d+\/\d+$/,
    );
  });

  it('strips raw lat/lng coordinates from privacy-safe Ticket Stub and Polaroid summaries', () => {
    const stub = buildPrivacySafeStubSummary({
      venueName: 'Matcha Kissa Nori',
      neighborhood: 'Nakameguro Canal',
      city: 'Tokyo',
      plotTwist: 'Dessert Comes First',
      walkMinsYou: 9,
      walkMinsPartner: 10,
      youName: 'Ryan',
      partnerName: 'Maya',
    });

    const stubJoined = `${stub.headline} ${stub.subline} ${stub.fairnessLine} ${stub.twistLine}`;
    expect(stubJoined).toContain('Nakameguro Canal');
    expect(stubJoined).toContain('Ryan 9m · Maya 10m walk');
    expect(stubJoined).not.toContain('35.6458');
    expect(stubJoined).not.toContain('139.6976');

    const polaroid = buildPrivacySafePolaroidSummary(SAMPLE_MEMORY_A);
    const polJoined = `${polaroid.headline} ${polaroid.subline} ${polaroid.fairnessLine}`;
    expect(polJoined).toContain('Nakameguro Canal, Tokyo');
    expect(polJoined).toContain('Ryan 9m · Maya 10m walk');
    expect(polJoined).not.toContain('35.645812');
    expect(polJoined).not.toContain('139.697634');
  });
});
