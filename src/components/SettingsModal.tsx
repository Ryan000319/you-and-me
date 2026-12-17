import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  MapPin,
  Bookmark,
  Music2,
  Camera,
  Globe,
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import {
  PROVIDER_META,
  isProviderConfigured,
  startOpenRouterPkceLogin,
} from '../services/aiService';
import type {
  AiProviderKey,
  AppSettings,
  FontPairingKey,
  SocialSourceKey,
  ThemeKey,
} from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const SOCIAL_KEYS: SocialSourceKey[] = ['maps', 'xhs', 'tiktok', 'instagram', 'facebook'];
const PROVIDER_KEYS: AiProviderKey[] = [
  'demo',
  'gemini',
  'openrouter',
  'openai',
  'anthropic',
  'ollama',
];

function renderSocialIcon(key: SocialSourceKey) {
  if (key === 'maps') return <MapPin size={16} strokeWidth={1.85} />;
  if (key === 'xhs') return <Bookmark size={16} strokeWidth={1.85} />;
  if (key === 'tiktok') return <Music2 size={16} strokeWidth={1.85} />;
  if (key === 'instagram') return <Camera size={16} strokeWidth={1.85} />;
  return <Globe size={16} strokeWidth={1.85} />;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onToast,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'apps' | 'ai' | 'style'>('apps');

  const toggleSocial = (key: SocialSourceKey, checked: boolean) => {
    onUpdateSettings({
      ...settings,
      enabledSocialApps: {
        ...settings.enabledSocialApps,
        [key]: checked,
      },
    });
  };

  const setProviderKey = (provider: AiProviderKey, value: string) => {
    onUpdateSettings({
      ...settings,
      providerKeys: {
        ...settings.providerKeys,
        [provider]: value,
      },
    });
  };

  const selectProvider = (provider: AiProviderKey) => {
    onUpdateSettings({
      ...settings,
      activeProvider: provider,
    });
    onToast(`Switched AI engine to ${PROVIDER_META[provider].shortLabel}.`);
  };

  const handleOpenRouterConnect = async () => {
    try {
      await startOpenRouterPkceLogin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to start OpenRouter login.');
    }
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settingsModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box">
        <div className="modal-head">
          <div>
            <h2 id="settingsModalTitle" className="modal-title">
              Connections &amp; Taste Settings
            </h2>
            <p className="modal-sub">
              Control which social apps power your Discovery Flow and connect your own AI account at $0 server cost.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Settings"
          >
            <X size={16} strokeWidth={1.85} />
          </button>
        </div>

        <div style={{ padding: '12px 22px 0' }}>
          <div className="segmented" role="tablist" aria-label="Settings sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'apps'}
              className={`seg-btn${activeTab === 'apps' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('apps')}
            >
              Connected Social Apps
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai'}
              className={`seg-btn${activeTab === 'ai' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('ai')}
            >
              Your Own AI Provider
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'style'}
              className={`seg-btn${activeTab === 'style' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('style')}
            >
              Theme &amp; Fonts
            </button>
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'apps' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                Toggling an app immediately updates both the badges on map Place Cards and which live scan nodes run in the AI Discovery Flow.
              </p>
              <div className="settings-grid-2">
                {SOCIAL_KEYS.map((key) => {
                  const meta = SOCIAL_SOURCE_META[key];
                  const enabled = settings.enabledSocialApps[key];
                  return (
                    <div key={key} className={`settings-card${enabled ? ' is-active' : ''}`}>
                      <div className="settings-card-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            className="collectible-icon"
                            style={{ width: 34, height: 34, borderRadius: 11 }}
                          >
                            {renderSocialIcon(key)}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>{meta.name}</div>
                            <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                              {enabled ? 'Active in scan & cards' : 'Paused'}
                            </div>
                          </div>
                        </div>
                        <label className="toggle-switch" aria-label={`Toggle ${meta.name}`}>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={(e) => toggleSocial(key, e.target.checked)}
                          />
                          <span className="toggle-track" />
                        </label>
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        {meta.subtitle}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  padding: '10px 13px',
                  borderRadius: 12,
                  background: 'var(--secondary-wash)',
                  color: 'var(--secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                <ShieldCheck size={17} strokeWidth={2} style={{ flexShrink: 0 }} />
                <span>
                  Bring your own free Gemini key, OpenRouter PKCE login, or local Ollama — keys stay strictly on this device ($0 developer cost).
                </span>
              </div>

              <div className="settings-grid-2">
                {PROVIDER_KEYS.map((key) => {
                  const meta = PROVIDER_META[key];
                  const isActive = settings.activeProvider === key;
                  const configured = isProviderConfigured(key, settings);
                  const currentKey = settings.providerKeys[key] || '';

                  return (
                    <div key={key} className={`settings-card${isActive ? ' is-active' : ''}`}>
                      <div className="settings-card-row">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{meta.label}</div>
                          <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                            {meta.badge} · {settings.providerModels[key] || meta.defaultModel}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={isActive ? 'btn-primary' : 'btn-soft'}
                          style={{ height: 34, padding: '0 13px' }}
                          onClick={() => selectProvider(key)}
                        >
                          {isActive ? 'Active' : 'Use'}
                        </button>
                      </div>

                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        {meta.description}
                      </p>

                      {key === 'openrouter' && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn-primary"
                            style={{ height: 34, fontSize: 13.5 }}
                            onClick={handleOpenRouterConnect}
                          >
                            <KeyRound size={14} strokeWidth={2} />
                            <span>Connect with OpenRouter (PKCE)</span>
                          </button>
                        </div>
                      )}

                      {meta.requiresKey && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <label className="field-label" htmlFor={`key-${key}`} style={{ marginBottom: 0 }}>
                              API Key ({configured ? 'Saved locally' : 'Optional'})
                            </label>
                            {meta.docsUrl && (
                              <a
                                href={meta.docsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="step-url-link"
                              >
                                <span>Get Key</span>
                                <ExternalLink size={12} strokeWidth={2} />
                              </a>
                            )}
                          </div>
                          <input
                            id={`key-${key}`}
                            className="cute-input"
                            type="password"
                            value={currentKey}
                            onChange={(e) => setProviderKey(key, e.target.value)}
                            placeholder={meta.keyPlaceholder}
                          />
                        </div>
                      )}

                      {key === 'ollama' && (
                        <div>
                          <label className="field-label" htmlFor="ollama-url">
                            Local Ollama Endpoint
                          </label>
                          <input
                            id="ollama-url"
                            className="cute-input"
                            type="url"
                            value={settings.ollamaUrl}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, ollamaUrl: e.target.value })
                            }
                            placeholder="http://localhost:11434"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'style' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="field-label">Color Palette</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(
                    [
                      ['patisserie', 'Blush Patisserie'],
                      ['peach', 'Peach Milk & Honey'],
                      ['lavender', 'Starlit Lavender'],
                    ] as [ThemeKey, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={settings.theme === k ? 'btn-primary' : 'btn-soft'}
                      onClick={() => onUpdateSettings({ ...settings, theme: k })}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="field-label">Rounded Font Pairing</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(
                    [
                      ['quicksand', 'Quicksand + Nunito (Cozy)'],
                      ['fredoka', 'Fredoka + Nunito (Bubbly)'],
                      ['mplus', 'M PLUS Rounded 1c (Tokyo Cafe)'],
                    ] as [FontPairingKey, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={settings.fontPairing === k ? 'btn-primary' : 'btn-soft'}
                      onClick={() => onUpdateSettings({ ...settings, fontPairing: k })}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: 13.5, color: 'var(--ink-tertiary)' }}>
            Saved automatically to local device storage.
          </span>
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
