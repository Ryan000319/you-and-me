import React, { useState } from 'react';
import {
  Plus,
  SlidersHorizontal,
  CalendarHeart,
  Camera,
  MapPin,
  Trash2,
  X,
} from 'lucide-react';
import { buildEsriAerialTileUrl } from '../services/photoVault';
import type { PolaroidMemory, SavedDatePlan } from '../types';
import { CouplePassportBanner } from './CouplePassportBanner';

export type { SavedDatePlan } from '../types';

interface HistorySidebarProps {
  plans: SavedDatePlan[];
  activePlanId?: string | null;
  memories: PolaroidMemory[];
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onNewDate: () => void;
  onSelectPlan: (plan: SavedDatePlan) => void;
  onDeletePlan?: (planId: string) => void;
  onSelectMemory: (memory: PolaroidMemory) => void;
  onOpenNewPolaroid: () => void;
  onOpenSettings: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  plans,
  activePlanId,
  memories,
  isMobileOpen = false,
  onCloseMobile,
  onNewDate,
  onSelectPlan,
  onDeletePlan,
  onSelectMemory,
  onOpenNewPolaroid,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'plans' | 'memories'>('plans');

  return (
    <aside
      className={`pane pane-sidebar${isMobileOpen ? ' is-mobile-open' : ''}`}
      aria-label="Plans and Memories"
    >
      {/* Clean Brand Header */}
      <div className="sidebar-brand-row">
        <div className="brand-lockup">
          <div className="brand-medallion">
            <img
              src={`${import.meta.env.BASE_URL}images/icon-192.png`}
              alt=""
              width={36}
              height={36}
              className="brand-emblem-img"
            />
          </div>
          <span className="brand-wordmark">You &amp; Me</span>
        </div>
        {isMobileOpen && onCloseMobile && (
          <button
            type="button"
            className="icon-close-btn mobile-sidebar-close"
            onClick={onCloseMobile}
            aria-label="Close menu"
          >
            <X size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Dedicated Full-Width Primary CTA (Zero Brand Clipping) */}
      <div className="sidebar-new-row">
        <button
          type="button"
          className="sidebar-new-btn"
          onClick={() => {
            setActiveTab('plans');
            onNewDate();
            onCloseMobile?.();
          }}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>New Date</span>
        </button>
      </div>

      {/* ONLY 2 Calm Tabs: Plans | Memories */}
      <div className="sidebar-tabs-wrap">
        <div className="sidebar-tabs is-two" role="tablist" aria-label="Saved views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'plans'}
            className={`sidebar-tab-btn${activeTab === 'plans' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('plans')}
          >
            <span>Plans</span>
            {plans.length > 0 && (
              <span className="tabular" style={{ opacity: 0.72 }}>
                {plans.length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'memories'}
            className={`sidebar-tab-btn${activeTab === 'memories' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('memories')}
          >
            <span>Memories</span>
            {memories.length > 0 && (
              <span className="tabular" style={{ opacity: 0.72 }}>
                {memories.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Spacious List */}
      <div className="thread-list">
        {activeTab === 'plans' && (
          <>
            {plans.length === 0 ? (
              <div className="sidebar-empty-box">
                <CalendarHeart
                  size={22}
                  strokeWidth={1.75}
                  style={{ color: 'var(--accent)', opacity: 0.85 }}
                  aria-hidden="true"
                />
                <p className="sidebar-empty-title">No dates picked yet</p>
                <p className="sidebar-empty-sub">
                  Browse the spot cards on the right and tap Pick This Spot to save a plan here.
                </p>
              </div>
            ) : (
              <ul className="sidebar-clean-list" role="list">
                {plans.map((plan) => {
                  const isActive = plan.id === activePlanId;
                  return (
                    <li key={plan.id} className="plan-list-row">
                      <button
                        type="button"
                        className={`thread-item${isActive ? ' is-active' : ''}`}
                        onClick={() => {
                          onSelectPlan(plan);
                          onCloseMobile?.();
                        }}
                      >
                        <div className="thread-top">
                          <span className="thread-title">{plan.venueName}</span>
                          <span className="thread-time tabular">{plan.createdAtLabel}</span>
                        </div>
                        <span className="thread-sub">
                          <MapPin
                            size={12}
                            strokeWidth={2}
                            style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }}
                            aria-hidden="true"
                          />
                          {plan.neighborhood} · {plan.walkMins} min walk
                        </span>
                        {plan.stop2 && (
                          <span
                            className="plan-stop2-badge"
                            title={`Stop 2: ${plan.stop2.venueName} (${plan.stop2.walkMinsFromStop1} min walk)`}
                          >
                            + Stop 2 · {plan.stop2.venueName}
                          </span>
                        )}
                      </button>
                      {onDeletePlan && (
                        <button
                          type="button"
                          className="plan-delete-btn"
                          aria-label={`Delete saved plan ${plan.venueName}`}
                          title="Delete plan"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePlan(plan.id);
                          }}
                        >
                          <Trash2 size={14} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {activeTab === 'memories' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <CouplePassportBanner plans={plans} memories={memories} />

            <button
              type="button"
              className="btn-soft is-accent"
              style={{ width: '100%', minHeight: 44 }}
              onClick={() => {
                onCloseMobile?.();
                onOpenNewPolaroid();
              }}
            >
              <Camera size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>Add Polaroid Memory</span>
            </button>

            {memories.length === 0 ? (
              <div className="sidebar-empty-box">
                <Camera
                  size={22}
                  strokeWidth={1.75}
                  style={{ color: 'var(--accent)', opacity: 0.85 }}
                  aria-hidden="true"
                />
                <p className="sidebar-empty-title">Your memory map is empty</p>
                <p className="sidebar-empty-sub">
                  Save a photo and a quick note after a date to pin a Polaroid onto your map.
                </p>
              </div>
            ) : (
              <ul className="sidebar-clean-list" role="list">
                {memories.map((mem) => {
                  const thumb =
                    mem.photoDataUrl ||
                    mem.aerialFallbackUrl ||
                    buildEsriAerialTileUrl(mem.lat, mem.lng, 16);
                  return (
                    <li key={mem.id}>
                      <button
                        type="button"
                        className="album-polaroid-item"
                        onClick={() => {
                          onSelectMemory(mem);
                          onCloseMobile?.();
                        }}
                      >
                        <img
                          src={thumb}
                          alt=""
                          width={52}
                          height={52}
                          className="album-polaroid-thumb"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="thread-top">
                            <span className="thread-title">{mem.venueName}</span>
                            <span className="thread-time tabular">{mem.dateISO}</span>
                          </div>
                          <span className="thread-sub">{mem.youNote || mem.neighborhood}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Quiet Bottom-Left Settings Dock */}
      <div className="sidebar-footer-dock">
        <button
          type="button"
          className="settings-dock-btn"
          style={{ minHeight: 44 }}
          onClick={() => {
            onCloseMobile?.();
            onOpenSettings();
          }}
        >
          <span className="settings-dock-left">
            <SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Settings</span>
          </span>
        </button>
      </div>
    </aside>
  );
};
