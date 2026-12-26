import React from 'react';
import { Compass, CalendarHeart, Camera, SlidersHorizontal } from 'lucide-react';
import { triggerLightHaptic } from '../utils/share';

export type MobileTabKey = 'pick' | 'plans' | 'memories' | 'settings';

export interface MobileTabBarProps {
  activeTab: MobileTabKey;
  plansCount?: number;
  memoriesCount?: number;
  onSelectTab: (tab: MobileTabKey) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  plansCount = 0,
  memoriesCount = 0,
  onSelectTab,
}) => {
  const tabs: Array<{
    id: MobileTabKey;
    label: string;
    Icon: typeof Compass;
    badge?: number;
  }> = [
    { id: 'pick', label: 'Pick', Icon: Compass },
    { id: 'plans', label: 'Plans', Icon: CalendarHeart, badge: plansCount },
    { id: 'memories', label: 'Memories', Icon: Camera, badge: memoriesCount },
    { id: 'settings', label: 'Settings', Icon: SlidersHorizontal },
  ];

  return (
    <nav className="mobile-tab-bar" role="tablist" aria-label="Primary navigation">
      {tabs.map(({ id, label, Icon, badge }) => {
        const isActive = activeTab === id;
        const hasBadge = typeof badge === 'number' && badge > 0;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-current={isActive ? 'page' : undefined}
            className={`mobile-tab-btn${isActive ? ' is-active' : ''}`}
            onClick={() => {
              triggerLightHaptic();
              onSelectTab(id);
            }}
          >
            <Icon size={20} strokeWidth={isActive ? 2.2 : 1.85} aria-hidden="true" />
            <span>{label}</span>
            {hasBadge && (
              <span
                className="mobile-tab-badge tabular"
                aria-label={`${badge} saved`}
              >
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
