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
  MapPin,
  Crosshair,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  AiProviderKey,
  ChatMessage,
  CravingMixerInput,
  DiscoveryTrace,
  Place,
} from '../types';
import { DiscoveryFlow } from './DiscoveryFlow';
import { PlacePhoto } from './PlacePhoto';

interface ChatPaneProps {
  messages: ChatMessage[];
  places: Place[];
  activeProvider: AiProviderKey;
  activeAreaLabel: string;
  locationSource?: 'gps' | 'edge-ip' | 'manual' | 'fallback';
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
  onLocateMe?: () => void;
  onTogglePinDrop?: () => void;
  onClearChat?: () => void;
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
  locationSource,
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
  onLocateMe,
  onTogglePinDrop,
  onClearChat,
}) => {
  const [draft, setDraft] = useState('');
  const [mixerOpen, setMixerOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [cravingA, setCravingA] = useState('Spicy Thai');
  const [cravingB, setCravingB] = useState('Handmade Pasta');
  const feedRef = useRef<HTMLDivElement | null>(null);

  const shortArea = activeAreaLabel.split(',')[0].trim() || 'nearby';
  const areaPhrase =
    shortArea === 'Locating...' || shortArea === 'Explore Area' ? 'nearby' : `in ${shortArea}`;
  const starterPrompts = useMemo(
    () => [
      `Best dinner spots ${areaPhrase}`,
      `Cozy cafe and dessert ${areaPhrase}`,
      `Local comfort food ${areaPhrase}`,
      `Quiet romantic table ${areaPhrase}`,
    ],
    [areaPhrase]
  );
  const dynamicCravingChips = starterPrompts;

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

            {onClearChat && messages.length > 0 && (
              <button
                type="button"
                className="pill-action-btn"
                onClick={onClearChat}
                title="Clear messages"
                aria-label="Clear chat"
              >
                <RotateCcw size={14} strokeWidth={1.9} />
                <span>Clear</span>
              </button>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {onClearChat && messages.length > 0 && (
              <button
                type="button"
                className="pill-action-btn"
                style={{ height: 30, fontSize: 13 }}
                onClick={onClearChat}
                aria-label="Clear chat"
              >
                <RotateCcw size={13} strokeWidth={1.9} />
                <span>Clear</span>
              </button>
            )}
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
        {messages.length === 0 && !liveTrace && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              padding: 14,
              borderRadius: 18,
              background: 'var(--surface-card)',
              border: '1.5px solid var(--border-hairline)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--accent)',
                }}
              >
                Getting Started
              </span>
              <h3
                style={{
                  fontFamily: 'var(--font-editorial)',
                  fontSize: 19,
                  fontWeight: 600,
                  color: 'var(--ink-primary)',
                }}
              >
                Find places together in 3 quick steps
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: 'var(--surface-linen)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
                  1. Set your location: {activeAreaLabel}
                  {locationSource === 'edge-ip' ? ' (estimated)' : ''}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {onLocateMe && (
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                      onClick={onLocateMe}
                    >
                      <Crosshair size={12} strokeWidth={2} />
                      <span>Locate Me</span>
                    </button>
                  )}
                  {onTogglePinDrop && (
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                      onClick={onTogglePinDrop}
                    >
                      <MapPin size={12} strokeWidth={2} />
                      <span>Drop Pin</span>
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: 'var(--surface-linen)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
                  2. {activeProvider === 'gemini' ? 'Google Gemini AI ready' : 'Choose your AI mode'}
                </div>
                {activeProvider === 'gemini' ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    Connected to Google Gemini for recommendations and spot Q&amp;A.
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      Live Map Search works free right now — or connect a free Google Gemini key for deeper answers.
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn-soft is-accent"
                        style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                        onClick={onOpenAiSettings}
                      >
                        <KeyRound size={12} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                        <span>Connect Free Gemini Key</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: 'var(--surface-linen)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={13} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                  <span>3. Pick a starter or ask anything</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="craving-chip"
                      disabled={isBusy}
                      onClick={() => onSendPrompt(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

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
                    const catLabel = p.cuisine
                      ? p.cuisine.split(';')[0].replace(/_/g, ' ')
                      : p.category;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="chat-pick-btn"
                        onClick={() => onFocusPlace(p.id)}
                      >
                        <PlacePhoto place={p} size="thumb" />
                        <div style={{ minWidth: 0 }}>
                          <div className="chat-pick-name">{p.name}</div>
                          <div className="chat-pick-sub tabular">
                            {p.hasRealRating && p.rating > 0 ? `${p.rating.toFixed(1)} · ` : ''}
                            {catLabel} · {p.walkMins} min walk
                          </div>
                        </div>
                        <ChevronRight size={17} strokeWidth={2} style={{ color: 'var(--accent)' }} />
                      </button>
                    );
                  })}
                </div>
              )}

              {msg.role === 'assistant' &&
                msg.followUpQuestions &&
                msg.followUpQuestions.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {msg.followUpQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        className="craving-chip"
                        disabled={isBusy}
                        onClick={() => onSendPrompt(question)}
                      >
                        {question}
                      </button>
                    ))}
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
