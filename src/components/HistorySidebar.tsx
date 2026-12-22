import React, { useState } from 'react';
import {
  Plus,
  SlidersHorizontal,
  Award,
  Camera,
  Check,
  Lock,
  Sparkles,
  UserPlus,
  Trophy,
} from 'lucide-react';
import {
  BINGO_BOARD_SQUARES,
  GAME_DECK_META,
  checkBingoLines,
} from '../data/gameDecks';
import { buildEsriAerialTileUrl } from '../services/photoVault';
import type {
  AiProviderKey,
  BingoSquareId,
  GameDeckKey,
  PolaroidMemory,
} from '../types';

interface HistorySidebarProps {
  activeDeck: GameDeckKey;
  unlockedDecks: GameDeckKey[];
  stampedBingoIds: BingoSquareId[];
  memories: PolaroidMemory[];
  activeProvider: AiProviderKey;
  partnerName: string;
  onSelectDeck: (deck: GameDeckKey) => void;
  onNewRound: () => void;
  onToggleBingoSquare: (id: BingoSquareId) => void;
  onSelectMemory: (memory: PolaroidMemory) => void;
  onOpenNewPolaroid: () => void;
  onOpenInviteTable: () => void;
  onOpenSettings: () => void;
}

const PROVIDER_SHORT: Record<AiProviderKey, string> = {
  demo: 'Pocket Game Master',
  gemini: 'Gemini Game Master',
  openrouter: 'OpenRouter',
  openai: 'ChatGPT',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

const VAULT_DECKS: GameDeckKey[] = [
  'cozy-15',
  'golden-hour',
  'rainy-sanctuary',
  'late-sweet',
];

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  activeDeck,
  unlockedDecks,
  stampedBingoIds,
  memories,
  activeProvider,
  partnerName,
  onSelectDeck,
  onNewRound,
  onToggleBingoSquare,
  onSelectMemory,
  onOpenNewPolaroid,
  onOpenInviteTable,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'bingo' | 'album'>('play');
  const bingoProgress = checkBingoLines(stampedBingoIds);
  const stampedSet = new Set(stampedBingoIds);

  return (
    <aside className="pane pane-sidebar" aria-label="Couple Vault Navigation">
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span className="brand-wordmark">You &amp; Me</span>
            <span
              className="tabular"
              style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-secondary)' }}
            >
              You &amp; {partnerName || 'Maya'} · {memories.length}{' '}
              {memories.length === 1 ? 'Date' : 'Dates'} Made
            </span>
          </div>
        </div>

        <button
          type="button"
          className="new-chat-icon-btn"
          onClick={onNewRound}
          title="Deal New Round"
          aria-label="Deal New Round"
        >
          <Plus size={18} strokeWidth={2.1} />
        </button>
      </div>

      {/* Segmented Couple Vault Tabs: Play | Bingo | Album */}
      <div className="sidebar-tabs-wrap">
        <div className="sidebar-tabs" role="tablist" aria-label="Couple Vault Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'play'}
            className={`sidebar-tab-btn${activeTab === 'play' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('play')}
          >
            Play
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bingo'}
            className={`sidebar-tab-btn${activeTab === 'bingo' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('bingo')}
          >
            <span>Bingo</span>
            <span className="tabular" style={{ opacity: 0.78 }}>
              {stampedBingoIds.length}/9
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'album'}
            className={`sidebar-tab-btn${activeTab === 'album' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('album')}
          >
            <span>Album</span>
            {memories.length > 0 && (
              <span className="tabular" style={{ opacity: 0.78 }}>
                {memories.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Vault Tab Content */}
      <div className="thread-list" role="region" aria-label="Couple Vault Content">
        {activeTab === 'play' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <button
              type="button"
              className="btn-soft is-accent"
              style={{ width: '100%', height: 37, fontSize: 13.5 }}
              onClick={onOpenInviteTable}
            >
              <UserPlus size={15} strokeWidth={2} style={{ color: 'var(--accent)' }} />
              <span>Sync Live Table with {partnerName || 'Maya'}</span>
            </button>

            <div className="field-label" style={{ marginTop: 4, marginBottom: 0 }}>
              Deck Vault
            </div>

            {VAULT_DECKS.map((deckKey) => {
              const meta = GAME_DECK_META[deckKey];
              const unlocked = unlockedDecks.includes(deckKey);
              const isActive = activeDeck === deckKey;
              return (
                <button
                  key={deckKey}
                  type="button"
                  className={`thread-item${isActive ? ' is-active' : ''}`}
                  onClick={() => onSelectDeck(deckKey)}
                >
                  <div className="thread-top">
                    <span
                      className="thread-title"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      {!unlocked && <Lock size={13} strokeWidth={2.2} />}
                      <span>{meta.title}</span>
                    </span>
                    <span className="thread-time tabular">
                      {unlocked ? (isActive ? 'Active' : 'Ready') : meta.badge}
                    </span>
                  </div>
                  <span className="thread-sub">{meta.subtitle}</span>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'bingo' && (
          <div className="bingo-board-wrap">
            <div className="bingo-meta-pill">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Award size={15} strokeWidth={2.1} />
                <span>3x3 Couple Bingo</span>
              </span>
              <span className="tabular">
                {bingoProgress.completedLines}{' '}
                {bingoProgress.completedLines === 1 ? 'line' : 'lines'}
              </span>
            </div>

            <p style={{ fontSize: 12.5, color: 'var(--ink-secondary)', padding: '0 2px' }}>
              No streaks, no expiry. Complete 1 row, column, or diagonal to unlock Rainy Sanctuary; 2 lines unlock Late-Night Sweet Tooth.
            </p>

            <div className="bingo-grid-3x3" role="grid" aria-label="3 by 3 Couple Bingo Board">
              {BINGO_BOARD_SQUARES.map((sq) => {
                const stamped = stampedSet.has(sq.id);
                return (
                  <button
                    key={sq.id}
                    type="button"
                    className={`bingo-square${stamped ? ' is-stamped' : ''}`}
                    aria-pressed={stamped}
                    title={`${sq.title}: ${sq.subtitle}`}
                    onClick={() => onToggleBingoSquare(sq.id)}
                  >
                    {stamped ? (
                      <span className="bingo-stamp-seal" aria-hidden="true">
                        <Check size={13} strokeWidth={2.8} />
                      </span>
                    ) : (
                      <Sparkles
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: 'var(--ink-tertiary)' }}
                      />
                    )}
                    <span className="bingo-square-title">{sq.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'album' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', height: 37, fontSize: 13.5 }}
              onClick={onOpenNewPolaroid}
            >
              <Camera size={15} strokeWidth={2} />
              <span>Stamp New Polaroid</span>
            </button>

            {memories.length === 0 ? (
              <p style={{ padding: '10px 6px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Your private 3D Polaroid Atlas starts here. Finish a date or stamp your favorite memory to pin it on the map.
              </p>
            ) : (
              memories.map((mem, idx) => {
                const thumb =
                  mem.photoDataUrl ||
                  mem.aerialFallbackUrl ||
                  buildEsriAerialTileUrl(mem.lat, mem.lng, 16);
                return (
                  <button
                    key={mem.id}
                    type="button"
                    className="album-polaroid-item"
                    onClick={() => onSelectMemory(mem)}
                  >
                    <img
                      src={thumb}
                      alt={mem.venueName}
                      width={52}
                      height={52}
                      className="album-polaroid-thumb"
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="thread-top">
                        <span className="thread-title">{mem.venueName}</span>
                        <span
                          className="tabular"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            fontSize: 12,
                            fontWeight: 700,
                            color: 'var(--accent)',
                          }}
                        >
                          {idx === 0 && <Trophy size={12} strokeWidth={2.2} />}#{idx + 1}
                        </span>
                      </div>
                      <span className="thread-sub">
                        {mem.neighborhood} · {mem.dateISO}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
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
