import React, { useState } from 'react';
import { Plus, SlidersHorizontal, Heart, Award, Trash2 } from 'lucide-react';
import type { AiProviderKey, DateThread, Place } from '../types';

interface HistorySidebarProps {
  threads: DateThread[];
  activeThreadId: string;
  places: Place[];
  activeProvider: AiProviderKey;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onDeleteThread?: (threadId: string) => void;
  onFocusPlace: (placeId: string) => void;
  onOpenSettings: () => void;
}

const PROVIDER_SHORT: Record<AiProviderKey, string> = {
  demo: 'Live Map Search',
  gemini: 'Google Gemini',
  openrouter: 'OpenRouter',
  openai: 'ChatGPT',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  threads,
  activeThreadId,
  places,
  activeProvider,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onFocusPlace,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'chats' | 'saved' | 'passport'>('chats');

  const savedPlaces = places.filter((p) => p.saved);
  const stampedPlaces = places.filter((p) => p.visitedStamp);

  return (
    <aside className="pane pane-sidebar" aria-label="You and Me Navigation">
      {/* Clean Top Brand Row */}
      <div className="sidebar-brand-row">
        <div className="brand-lockup">
          <div className="brand-medallion">
            <img
              src="/images/brand-emblem.png"
              alt="You and Me emblem"
              width={36}
              height={36}
              className="brand-emblem-img"
            />
          </div>
          <span className="brand-wordmark">You &amp; Me</span>
        </div>

        <button
          type="button"
          className="new-chat-icon-btn"
          onClick={() => {
            setActiveTab('chats');
            onNewThread();
          }}
          title="New Date Idea"
          aria-label="New Date Idea"
        >
          <Plus size={18} strokeWidth={2.1} />
        </button>
      </div>

      {/* Single Clean Segmented Tab Row: Chats | Saved | Passport */}
      <div className="sidebar-tabs-wrap">
        <div className="sidebar-tabs" role="tablist" aria-label="Sidebar Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chats'}
            className={`sidebar-tab-btn${activeTab === 'chats' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('chats')}
          >
            Chats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            className={`sidebar-tab-btn${activeTab === 'saved' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('saved')}
          >
            <span>Saved</span>
            {savedPlaces.length > 0 && (
              <span className="tabular" style={{ opacity: 0.75 }}>
                {savedPlaces.length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'passport'}
            className={`sidebar-tab-btn${activeTab === 'passport' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('passport')}
          >
            <span>Passport</span>
            {stampedPlaces.length > 0 && (
              <span className="tabular" style={{ opacity: 0.75 }}>
                {stampedPlaces.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Tab List */}
      <div className="thread-list" role="list">
        {activeTab === 'chats' &&
          threads.map((t) => {
            const isActive = t.id === activeThreadId;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                className={`thread-item${isActive ? ' is-active' : ''}`}
                onClick={() => onSelectThread(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectThread(t.id);
                  }
                }}
              >
                <div className="thread-top">
                  <span className="thread-title">{t.title}</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                    <span className="thread-time tabular">{t.updatedAt}</span>
                    {onDeleteThread && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteThread(t.id);
                        }}
                        aria-label={`Delete ${t.title}`}
                        title="Delete chat"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--ink-tertiary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={13} strokeWidth={1.9} />
                      </button>
                    )}
                  </div>
                </div>
                <span className="thread-sub">{t.subtitle}</span>
              </div>
            );
          })}

        {activeTab === 'saved' && (
          <>
            {savedPlaces.map((p) => (
              <button
                key={p.id}
                type="button"
                className="thread-item"
                onClick={() => onFocusPlace(p.id)}
              >
                <div className="thread-top">
                  <span className="thread-title">{p.name}</span>
                  <span
                    className="tabular"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: 'var(--accent)',
                    }}
                  >
                    <Heart size={13} fill="currentColor" strokeWidth={1.8} />
                    {p.hasRealRating && p.rating > 0 ? p.rating.toFixed(1) : 'Saved'}
                  </span>
                </div>
                <span className="thread-sub">
                  {p.neighborhood} · {p.priceLevel} · {p.walkMins} min walk
                </span>
              </button>
            ))}
            {savedPlaces.length === 0 && (
              <p style={{ padding: '12px 8px', fontSize: 14, color: 'var(--ink-secondary)' }}>
                Tap the heart on any spot card to save places together.
              </p>
            )}
          </>
        )}

        {activeTab === 'passport' && (
          <>
            <div className="passport-summary-pill">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Award size={16} strokeWidth={2} />
                <span>Foodie Passport</span>
              </span>
              <span className="tabular">
                {stampedPlaces.length}/{places.length} stamped
              </span>
            </div>

            {stampedPlaces.map((p) => (
              <button
                key={p.id}
                type="button"
                className="thread-item"
                onClick={() => onFocusPlace(p.id)}
              >
                <div className="thread-top">
                  <span className="thread-title">{p.name}</span>
                  <span
                    className="tabular"
                    style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--secondary)' }}
                  >
                    Stamped
                  </span>
                </div>
                <span className="thread-sub">
                  {p.neighborhood} · {p.city}
                </span>
              </button>
            ))}
            {stampedPlaces.length === 0 && (
              <p style={{ padding: '10px 8px', fontSize: 14, color: 'var(--ink-secondary)' }}>
                Mark spots you visit together to collect keepsake passport stamps.
              </p>
            )}
          </>
        )}
      </div>

      {/* Pinned Bottom-Left Settings Dock */}
      <div className="sidebar-footer-dock">
        <button
          type="button"
          className="settings-dock-btn"
          onClick={onOpenSettings}
          aria-label="Open Settings"
        >
          <span className="settings-dock-left">
            <span className="live-dot" aria-hidden="true" />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {PROVIDER_SHORT[activeProvider]}
            </span>
          </span>
          <span className="settings-dock-right">
            <span>Settings</span>
            <SlidersHorizontal size={15} strokeWidth={1.9} />
          </span>
        </button>
      </div>
    </aside>
  );
};
