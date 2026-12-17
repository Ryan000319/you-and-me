import React, { useEffect, useState } from 'react';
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
  CheckCircle2,
  AlertCircle,
  Loader2,
  Radio,
  Trash2,
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import {
  PROVIDER_META,
  isProviderConfigured,
  startOpenRouterPkceLogin,
  testProviderConnection,
} from '../services/aiService';
import {
  getSyncMode,
  testFirebaseConnection,
  type SyncMode,
} from '../services/roomSync';
import {
  clearFirebaseConfig,
  loadFirebaseConfig,
  saveFirebaseConfig,
  type FirebaseWebConfig,
} from '../services/storage';
import type {
  AiProviderKey,
  AppSettings,
  FontPairingKey,
  SocialSourceKey,
  ThemeKey,
} from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  initialTab?: 'apps' | 'ai' | 'style';
  onUpdateSettings: (next: AppSettings) => void;
  onSyncModeChange?: () => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

interface ConnectionTestState {
  status: 'idle' | 'testing' | 'ok' | 'error';
  message?: string;
  latencyMs?: number;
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
  initialTab = 'apps',
  onUpdateSettings,
  onSyncModeChange,
  onToast,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'apps' | 'ai' | 'style'>(initialTab);
  const [providerTests, setProviderTests] = useState<
    Partial<Record<AiProviderKey, ConnectionTestState>>
  >({});

  const initialFb = loadFirebaseConfig();
  const [fbApiKey, setFbApiKey] = useState(initialFb?.apiKey || '');
  const [fbProjectId, setFbProjectId] = useState(initialFb?.projectId || '');
  const [fbAppId, setFbAppId] = useState(initialFb?.appId || '');
  const [fbAuthDomain, setFbAuthDomain] = useState(initialFb?.authDomain || '');
  const [syncMode, setSyncMode] = useState<SyncMode>(() => getSyncMode());
  const [fbTestState, setFbTestState] = useState<ConnectionTestState>({ status: 'idle' });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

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
    const shouldAutoActivate = value.trim().length > 0 && provider !== 'demo';
    const nextSettings: AppSettings = {
      ...settings,
      ...(shouldAutoActivate ? { activeProvider: provider } : {}),
      providerKeys: {
        ...settings.providerKeys,
        [provider]: value,
      },
    };
    onUpdateSettings(nextSettings);
    setProviderTests((prev) => ({ ...prev, [provider]: { status: 'idle' } }));
  };

  const selectProvider = (provider: AiProviderKey) => {
    onUpdateSettings({
      ...settings,
      activeProvider: provider,
    });
    onToast(`Switched discovery engine to ${PROVIDER_META[provider].label}.`);
  };

  const handleTestProvider = async (provider: AiProviderKey) => {
    setProviderTests((prev) => ({
      ...prev,
      [provider]: { status: 'testing', message: 'Testing connection...' },
    }));
    try {
      const result = await testProviderConnection(provider, settings);
      setProviderTests((prev) => ({
        ...prev,
        [provider]: {
          status: result.ok ? 'ok' : 'error',
          message: result.ok
            ? `Verified (${result.latencyMs}ms)`
            : result.message,
          latencyMs: result.latencyMs,
        },
      }));
    } catch (err) {
      setProviderTests((prev) => ({
        ...prev,
        [provider]: {
          status: 'error',
          message: err instanceof Error ? err.message : 'Connection test failed.',
        },
      }));
    }
  };

  const buildDraftFirebaseConfig = (): FirebaseWebConfig | null => {
    const apiKey = fbApiKey.trim();
    const projectId = fbProjectId.trim();
    const appId = fbAppId.trim();
    if (!apiKey || !projectId || !appId) return null;
    return {
      apiKey,
      projectId,
      appId,
      authDomain: fbAuthDomain.trim() || `${projectId}.firebaseapp.com`,
    };
  };

  const handleSaveFirebase = () => {
    const draft = buildDraftFirebaseConfig();
    if (!draft) {
      onToast('Enter apiKey, projectId, and appId to enable Firebase Spark sync.');
      return;
    }
    saveFirebaseConfig(draft);
    setFbAuthDomain(draft.authDomain);
    setSyncMode(getSyncMode());
    setFbTestState({ status: 'idle' });
    onSyncModeChange?.();
    onToast('Saved Firebase Spark config for 2-phone live sync.');
  };

  const handleTestFirebase = async () => {
    const draft = buildDraftFirebaseConfig() || loadFirebaseConfig() || undefined;
    setFbTestState({ status: 'testing', message: 'Testing Firebase...' });
    const result = await testFirebaseConnection(draft);
    setFbTestState({
      status: result.ok ? 'ok' : 'error',
      message: result.ok
        ? `Verified (${result.latencyMs}ms) · ${result.message}`
        : result.message,
      latencyMs: result.latencyMs,
    });
  };

  const handleClearFirebase = () => {
    clearFirebaseConfig();
    setFbApiKey('');
    setFbProjectId('');
    setFbAppId('');
    setFbAuthDomain('');
    setSyncMode(getSyncMode());
    setFbTestState({ status: 'idle' });
    onSyncModeChange?.();
    onToast('Cleared Firebase config. Using same-browser multi-tab sync.');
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
                  const testState = providerTests[key];

                  return (
                    <div key={key} className={`settings-card${isActive ? ' is-active' : ''}`}>
                      <div className="settings-card-row">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{meta.label}</div>
                          <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                            {meta.badge}
                            {key !== 'demo' ? ` · ${settings.providerModels[key] || meta.defaultModel}` : ''}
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
                              API Key ({configured ? 'Saved locally' : 'Auto-activates on paste'})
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

                      <div className="provider-test-row">
                        <button
                          type="button"
                          className="btn-soft"
                          style={{ height: 31, padding: '0 11px', fontSize: 13 }}
                          disabled={testState?.status === 'testing'}
                          onClick={() => void handleTestProvider(key)}
                        >
                          {testState?.status === 'testing' ? (
                            <Loader2 size={13} strokeWidth={2} className="spin-icon" />
                          ) : null}
                          <span>
                            {testState?.status === 'testing' ? 'Testing...' : 'Test Connection'}
                          </span>
                        </button>

                        {testState && testState.status !== 'idle' && testState.status !== 'testing' && (
                          <span
                            className={`test-status-pill${testState.status === 'ok' ? ' is-ok' : ' is-err'}`}
                          >
                            {testState.status === 'ok' ? (
                              <CheckCircle2 size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                            ) : (
                              <AlertCircle size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                            )}
                            <span>{testState.message}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 2-Phone Live Sync (Firebase Spark Free) Card */}
              <div className={`settings-card${syncMode === 'firebase' ? ' is-active' : ''}`}>
                <div className="settings-card-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      className="collectible-icon"
                      style={{ width: 34, height: 34, borderRadius: 11 }}
                    >
                      <Radio size={16} strokeWidth={1.9} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>
                        2-Phone Live Sync (Firebase Spark Free)
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                        {syncMode === 'firebase'
                          ? 'Firebase Spark Live Sync active'
                          : 'Same-browser multi-tab sync active'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`sync-mode-badge${syncMode === 'firebase' ? ' is-firebase' : ''}`}
                  >
                    <span className="live-dot" aria-hidden="true" />
                    <span>
                      {syncMode === 'firebase'
                        ? 'Firebase Spark Live Sync active'
                        : 'Same-browser multi-tab sync active'}
                    </span>
                  </span>
                </div>

                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Multi-tab Invite to Table sync works automatically in this browser. Add your own free Firebase Spark Web config to sync live across two separate phones at $0/month.
                </p>

                <div className="settings-grid-2">
                  <div>
                    <label className="field-label" htmlFor="fb-api-key">
                      Firebase API Key
                    </label>
                    <input
                      id="fb-api-key"
                      className="cute-input"
                      type="password"
                      value={fbApiKey}
                      onChange={(e) => setFbApiKey(e.target.value)}
                      placeholder="AIzaSy..."
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="fb-project-id">
                      Project ID
                    </label>
                    <input
                      id="fb-project-id"
                      className="cute-input"
                      type="text"
                      value={fbProjectId}
                      onChange={(e) => setFbProjectId(e.target.value)}
                      placeholder="you-and-me-tables"
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="fb-app-id">
                      App ID
                    </label>
                    <input
                      id="fb-app-id"
                      className="cute-input"
                      type="text"
                      value={fbAppId}
                      onChange={(e) => setFbAppId(e.target.value)}
                      placeholder="1:1234567890:web:abc123"
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="fb-auth-domain">
                      Auth Domain
                    </label>
                    <input
                      id="fb-auth-domain"
                      className="cute-input"
                      type="text"
                      value={fbAuthDomain}
                      onChange={(e) => setFbAuthDomain(e.target.value)}
                      placeholder={
                        fbProjectId.trim()
                          ? `${fbProjectId.trim()}.firebaseapp.com`
                          : 'your-project.firebaseapp.com'
                      }
                    />
                  </div>
                </div>

                <div className="provider-test-row" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 32, padding: '0 13px', fontSize: 13 }}
                    onClick={handleSaveFirebase}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 32, padding: '0 12px', fontSize: 13 }}
                    disabled={fbTestState.status === 'testing'}
                    onClick={() => void handleTestFirebase()}
                  >
                    {fbTestState.status === 'testing' ? (
                      <Loader2 size={13} strokeWidth={2} className="spin-icon" />
                    ) : null}
                    <span>{fbTestState.status === 'testing' ? 'Testing...' : 'Test'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ height: 32, padding: '0 11px', fontSize: 13 }}
                    onClick={handleClearFirebase}
                  >
                    <Trash2 size={13} strokeWidth={1.9} />
                    <span>Clear</span>
                  </button>

                  {fbTestState.status !== 'idle' && fbTestState.status !== 'testing' && (
                    <span
                      className={`test-status-pill${fbTestState.status === 'ok' ? ' is-ok' : ' is-err'}`}
                    >
                      {fbTestState.status === 'ok' ? (
                        <CheckCircle2 size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                      ) : (
                        <AlertCircle size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                      )}
                      <span>{fbTestState.message}</span>
                    </span>
                  )}
                </div>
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
