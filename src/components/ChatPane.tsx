import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  UserPlus,
  ArrowUp,
  ChevronRight,
  Check,
  Users,
  Shuffle,
  X,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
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
  activeAreaLabel: string;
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
  onOpenAiSettings: () => void;
}

const PROVIDER_PILL_LABELS: Record<AiProviderKey, string> = {
  demo: 'Live Map Search',
  gemini: 'Google Gemini',
  openrouter: 'OpenRouter',
  openai: 'ChatGPT',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

export const ChatPane: React.FC<ChatPaneProps> = ({
  messages,
  places,
  activeProvider,
  activeAreaLabel,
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
  onOpenAiSettings,
}) => {
  const [draft, setDraft] = useState('');
  const [mixerOpen, setMixerOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [cravingA, setCravingA] = useState('Spicy Thai');
  const [cravingB, setCravingB] = useState('Handmade Pasta');
  const feedRef = useRef<HTMLDivElement | null>(null);

  const shortArea = activeAreaLabel.split(',')[0].trim() || 'nearby';
  const dynamicCravingChips = useMemo(
    () => [
      `Cozy coffee in ${shortArea}`,
      'Best ramen nearby',
      'Romantic dinner spot',
      'Late-night bites',
      `Matcha & dessert in ${shortArea}`,
    ],
    [shortArea]
  );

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

      {/* Sleek Dismissible Live Map Search Banner */}
      {activeProvider === 'demo' && !bannerDismissed && (
        <div className="chat-mode-banner" role="status">
          <span className="chat-mode-banner-text">
            Live Map Search active — Add a free Google Gemini key in 15s for full AI
          </span>
          <div className="chat-mode-banner-actions">
            <button
              type="button"
              className="chat-mode-connect-btn"
              onClick={onOpenAiSettings}
            >
              <KeyRound size={12} strokeWidth={2.1} />
              <span>Connect Gemini</span>
            </button>
            <button
              type="button"
              className="chat-mode-dismiss-btn"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss Live Map Search notice"
            >
              <X size={13} strokeWidth={2} />
            </button>
          </div>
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

              <div className={`msg-bubble${msg.isError ? ' is-error' : ''}`}>
                {msg.isError && (
                  <div className="msg-error-head">
                    <AlertCircle size={15} strokeWidth={2.1} />
                    <span>AI Provider Needs Attention</span>
                  </div>
                )}
                <span>{msg.text}</span>
                {msg.isError && (
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 34, padding: '0 13px', fontSize: 13.5 }}
                      onClick={onOpenAiSettings}
                    >
                      <KeyRound size={14} strokeWidth={2} />
                      <span>Open AI Settings</span>
                    </button>
                  </div>
                )}
              </div>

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
                        <img
                          src={p.image}
                          alt={p.name}
                          width={44}
                          height={44}
                          className="chat-pick-img"
                        />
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
          {dynamicCravingChips.map((chip) => (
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
