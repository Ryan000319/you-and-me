import React, { useEffect, useRef, useState } from 'react';
import {
  UserPlus,
  ArrowUp,
  ChevronRight,
  Check,
  Users,
  Shuffle,
  X,
} from 'lucide-react';
import { QUICK_CRAVING_CHIPS } from '../data/seedData';
import type {
  AiProviderKey,
  ChatMessage,
  CravingMixerInput,
  DiscoveryTrace,
  Place,
} from '../types';
import { DiscoveryFlow } from './DiscoveryFlow';

interface ChatPaneProps {
  messages: ChatMessage[];
  places: Place[];
  activeProvider: AiProviderKey;
  partnerJoined: boolean;
  partnerName: string;
  liveTrace: DiscoveryTrace | null;
  isBusy: boolean;
  compactIos?: boolean;
  onSendPrompt: (text: string) => void;
  onRunMixer: (mixer: CravingMixerInput) => void;
  onSurpriseUs: () => void;
  onFocusPlace: (placeId: string) => void;
  onOpenInviteTable: () => void;
}

const PROVIDER_PILL_LABELS: Record<AiProviderKey, string> = {
  demo: 'Instant AI',
  gemini: 'Gemini 2.5',
  openrouter: 'OpenRouter',
  openai: 'ChatGPT',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

export const ChatPane: React.FC<ChatPaneProps> = ({
  messages,
  places,
  activeProvider,
  partnerJoined,
  partnerName,
  liveTrace,
  isBusy,
  compactIos = false,
  onSendPrompt,
  onRunMixer,
  onSurpriseUs,
  onFocusPlace,
  onOpenInviteTable,
}) => {
  const [draft, setDraft] = useState('');
  const [mixerOpen, setMixerOpen] = useState(false);
  const [cravingA, setCravingA] = useState('Spicy Thai');
  const [cravingB, setCravingB] = useState('Handmade Pasta');
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, liveTrace]);

  const placeMap = new Map(places.map((p) => [p.id, p]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isBusy) return;
    setDraft('');
    onSendPrompt(cleaned);
  };

  const handleMixerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setMixerOpen(false);
    onRunMixer({
      personAName: 'You',
      personACraving: cravingA.trim() || 'Spicy Thai',
      personBName: partnerName || 'Maya',
      personBCraving: cravingB.trim() || 'Handmade Pasta',
    });
  };

  return (
    <aside className="pane pane-chat" aria-label="Ask Together Chat">
      {!compactIos ? (
        <div className="chat-header-single">
          <h2 className="chat-heading">Ask Together</h2>

          <div className="chat-head-right">
            {partnerJoined && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: 'var(--secondary)',
                }}
              >
                <span className="monogram-stack" aria-hidden="true">
                  <span className="monogram-ring">Y</span>
                  <span className="monogram-ring is-guest">
                    {partnerName.charAt(0).toUpperCase()}
                  </span>
                </span>
                <span style={{ whiteSpace: 'nowrap' }}>{partnerName}</span>
              </span>
            )}

            <button
              type="button"
              className="pill-action-btn"
              onClick={onOpenInviteTable}
            >
              <UserPlus size={15} strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
              <span>Invite</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '7px 12px',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            background: 'var(--bg-canvas)',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
            {partnerJoined ? `Co-planning with ${partnerName}` : 'Ask Together'}
          </span>
          <button
            type="button"
            className="pill-action-btn"
            style={{ height: 30, fontSize: 13.5 }}
            onClick={onOpenInviteTable}
          >
            <UserPlus size={14} strokeWidth={1.85} style={{ color: 'var(--accent)' }} />
            <span>Invite</span>
          </button>
        </div>
      )}

      {/* Spacious Message Feed */}
      <div ref={feedRef} className="chat-feed">
        {messages.map((msg) => {
          if (msg.role === 'rsvp' && msg.rsvpMeta) {
            return (
              <div key={msg.id} className="msg-wrap is-assistant">
                <div className="rsvp-chat-card">
                  <div className="rsvp-chat-kicker">
                    <Check size={15} strokeWidth={2.4} />
                    <span>
                      {msg.rsvpMeta.status === 'accepted'
                        ? 'Accepted · Added to Our Dates'
                        : 'New Time Suggested'}
                    </span>
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-editorial)',
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                  >
                    {msg.rsvpMeta.venueName}
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--ink-secondary)' }} className="tabular">
                    {msg.rsvpMeta.guestName ? `${msg.rsvpMeta.guestName} · ` : ''}
                    {msg.rsvpMeta.dateLabel}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className={`msg-wrap is-${msg.role}`}>
              <div className="msg-meta">
                <span>{msg.senderName}</span>
                <span className="tabular">· {msg.timestamp}</span>
              </div>

              {msg.role === 'assistant' && msg.discoveryTrace && (
                <DiscoveryFlow trace={msg.discoveryTrace} isLive={false} />
              )}

              <div className="msg-bubble">{msg.text}</div>

              {msg.role === 'assistant' && msg.placeIds && msg.placeIds.length > 0 && (
                <div className="chat-picks">
                  {msg.placeIds.map((pid) => {
                    const p = placeMap.get(pid);
                    if (!p) return null;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="chat-pick-btn"
                        onClick={() => onFocusPlace(p.id)}
                      >
                        <img src={p.image} alt={p.name} className="chat-pick-img" />
                        <div style={{ minWidth: 0 }}>
                          <div className="chat-pick-name">{p.name}</div>
                          <div className="chat-pick-sub tabular">
                            {p.matchScore}% · {p.rating.toFixed(1)} · {p.walkMins} min
                          </div>
                        </div>
                        <ChevronRight size={17} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {liveTrace && (
          <div className="msg-wrap is-assistant">
            <div className="msg-meta">
              <span>You &amp; Me · {PROVIDER_PILL_LABELS[activeProvider]}</span>
            </div>
            <DiscoveryFlow trace={liveTrace} isLive={true} />
          </div>
        )}
      </div>

      {/* Clean Composer Zone with Tucked Craving Mixer & Surprise Us */}
      <div className="composer-zone">
        {mixerOpen && (
          <form className="composer-mixer-popover" onSubmit={handleMixerSubmit}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 14.5,
                  fontWeight: 700,
                }}
              >
                Craving Mixer (2 People)
              </span>
              <button
                type="button"
                className="icon-close-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setMixerOpen(false)}
                aria-label="Close Craving Mixer"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="text"
                className="cute-input"
                value={cravingA}
                onChange={(e) => setCravingA(e.target.value)}
                placeholder="My craving"
                aria-label="My craving"
              />
              <input
                type="text"
                className="cute-input"
                value={cravingB}
                onChange={(e) => setCravingB(e.target.value)}
                placeholder="Their craving"
                aria-label="Their craving"
              />
            </div>
            <button type="submit" className="btn-primary" style={{ height: 35 }} disabled={isBusy}>
              Blend Halfway Match
            </button>
          </form>
        )}

        <div className="chips-rail">
          {QUICK_CRAVING_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              className="craving-chip"
              disabled={isBusy}
              onClick={() => onSendPrompt(chip)}
            >
              {chip}
            </button>
          ))}
        </div>

        <form className="composer-input-row" onSubmit={handleSubmit}>
          <input
            type="text"
            className="composer-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask cravings or paste a social link..."
            disabled={isBusy}
          />
          <button
            type="submit"
            className="composer-send"
            aria-label="Send message"
            disabled={isBusy}
          >
            <ArrowUp size={18} strokeWidth={2.2} />
          </button>
        </form>

        <div className="composer-tools-row">
          <button
            type="button"
            className={`tool-chip-btn${mixerOpen ? ' is-active' : ''}`}
            onClick={() => setMixerOpen((v) => !v)}
          >
            <Users size={14} strokeWidth={1.9} />
            <span>Craving Mixer</span>
          </button>
          <button
            type="button"
            className="tool-chip-btn"
            disabled={isBusy}
            onClick={onSurpriseUs}
          >
            <Shuffle size={14} strokeWidth={1.9} />
            <span>Surprise Us</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
