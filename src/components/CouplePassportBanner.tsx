import React, { useMemo } from 'react';
import { Award, Check, Compass } from 'lucide-react';
import type { PolaroidMemory, SavedDatePlan } from '../types';

export interface CouplePassportBannerProps {
  plans: SavedDatePlan[];
  memories: PolaroidMemory[];
  compact?: boolean;
}

interface MilestoneBadge {
  id: string;
  label: string;
  earned: boolean;
}

export const CouplePassportBanner: React.FC<CouplePassportBannerProps> = ({
  plans,
  memories,
  compact = false,
}) => {
  const { totalPlans, totalMemories, uniqueNeighborhoods, milestones, earnedCount } = useMemo(() => {
    const areaSet = new Set<string>();
    for (const plan of plans) {
      const area = plan.neighborhood?.trim().toLowerCase();
      if (area) areaSet.add(area);
      const stop2Area = plan.stop2?.neighborhood?.trim().toLowerCase();
      if (stop2Area) areaSet.add(stop2Area);
    }
    for (const memory of memories) {
      const area = memory.neighborhood?.trim().toLowerCase();
      if (area) areaSet.add(area);
    }

    const areaCount = areaSet.size;
    const badgeList: MilestoneBadge[] = [
      {
        id: 'first-date',
        label: 'First Date',
        earned: plans.length >= 1,
      },
      {
        id: 'two-stop',
        label: '2-Stop Night',
        earned: plans.some((p) => Boolean(p.stop2)),
      },
      {
        id: 'matched-together',
        label: 'Matched Together',
        earned: plans.some((p) => Boolean(p.matchedTogether)),
      },
      {
        id: 'memory-keeper',
        label: 'Memory Keeper',
        earned: memories.length >= 1,
      },
      {
        id: 'explorer',
        label: 'Explorer (3+ Areas)',
        earned: areaCount >= 3,
      },
    ];

    return {
      totalPlans: plans.length,
      totalMemories: memories.length,
      uniqueNeighborhoods: areaCount,
      milestones: badgeList,
      earnedCount: badgeList.filter((m) => m.earned).length,
    };
  }, [plans, memories]);

  return (
    <section
      className={`passport-banner${compact ? ' is-compact' : ''}`}
      aria-label="Couple Date Passport"
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: 'var(--font-editorial)',
            fontStyle: 'italic',
            fontSize: compact ? 16 : 17.5,
            fontWeight: 600,
            color: 'var(--ink-primary)',
          }}
        >
          <Compass size={15} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <span>Couple Date Passport</span>
        </div>
        <span
          className="tabular"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--font-display)',
            fontSize: 11.5,
            fontWeight: 800,
            color: earnedCount > 0 ? 'var(--accent)' : 'var(--ink-tertiary)',
          }}
        >
          <Award size={12} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {earnedCount}/{milestones.length}
          </span>
        </span>
      </div>

      <div className="passport-stats-row">
        <div className="passport-stat">
          <strong className="tabular">{totalPlans}</strong>
          <span>{totalPlans === 1 ? 'Date' : 'Dates'}</span>
        </div>
        <div className="passport-stat">
          <strong className="tabular">{totalMemories}</strong>
          <span>{totalMemories === 1 ? 'Memory' : 'Memories'}</span>
        </div>
        <div className="passport-stat">
          <strong className="tabular">{uniqueNeighborhoods}</strong>
          <span>{uniqueNeighborhoods === 1 ? 'Area' : 'Areas'}</span>
        </div>
      </div>

      <div className="passport-badges-row" role="list" aria-label="Couple milestones">
        {milestones.map((badge) => (
          <span
            key={badge.id}
            role="listitem"
            className={`passport-badge${badge.earned ? ' is-earned' : ''}`}
            aria-label={`${badge.label}: ${badge.earned ? 'earned' : 'not earned yet'}`}
          >
            {badge.earned && <Check size={11} strokeWidth={2.6} aria-hidden="true" />}
            <span>{badge.label}</span>
          </span>
        ))}
      </div>
    </section>
  );
};
