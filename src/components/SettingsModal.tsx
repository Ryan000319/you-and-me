import React, { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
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
  Eye,
  EyeOff,
  RefreshCw,
  Check,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { SOCIAL_SOURCE_META } from '../data/seedData';
import {
  PROVIDER_META,
  fetchProviderModels,
  isProviderConfigured,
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
  const [revealedKeys, setRevealedKeys] = useState<
    Partial<Record<AiProviderKey, boolean>>
  >({});
  const [fetchedModels, setFetchedModels] = useState<
    Partial<Record<AiProviderKey, string[]>>
  >({});
  const [fetchingModels, setFetchingModels] = useState<
    Partial<Record<AiProviderKey, boolean>>
  >({});
  const [customModelMode, setCustomModelMode] = useState<
    Partial<Record<AiProviderKey, boolean>>
  >({});

  const initialFb = loadFirebaseConfig();
  const [fbApiKey, setFbApiKey] = useState(initialFb?.apiKey || '');
  const [fbProjectId, setFbProjectId] = useState(initialFb?.projectId || '');
  const [fbAppId, setFbAppId] = useState(initialFb?.appId || '');
  const [fbAuthDomain, setFbAuthDomain] = useState(initialFb?.authDomain || '');
  const [syncMode, setSyncMode] = useState<SyncMode>(() => getSyncMode());
  const [showSyncSetup, setShowSyncSetup] = useState<boolean>(() => getSyncMode() === 'firebase');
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
    const trimmed = value.trim();
    const shouldAutoActivate = trimmed.length > 0 && provider !== 'demo';
    const nextSettings: AppSettings = {
      ...settings,
      ...(shouldAutoActivate ? { activeProvider: provider } : {}),
      providerKeys: {
        ...settings.providerKeys,
        [provider]: trimmed,
      },
    };
    onUpdateSettings(nextSettings);
    setProviderTests((prev) => ({ ...prev, [provider]: { status: 'idle' } }));

    if (
      provider === 'gemini' &&
      (trimmed.startsWith('AQ.') || trimmed.startsWith('AIza')) &&
      trimmed.length >= 25
    ) {
      void handleTestProvider('gemini', nextSettings);
      void handleFetchModels('gemini', nextSettings);
    }
  };

  const clearProviderKey = (provider: AiProviderKey) => {
    const nextKeys = { ...settings.providerKeys };
    delete nextKeys[provider];
    onUpdateSettings({
      ...settings,
      activeProvider: settings.activeProvider === provider ? 'demo' : settings.activeProvider,
      providerKeys: nextKeys,
    });
    setProviderTests((prev) => ({ ...prev, [provider]: { status: 'idle' } }));
    onToast(`Cleared ${PROVIDER_META[provider].shortLabel} key.`);
  };

  const setProviderModel = (provider: AiProviderKey, modelId: string) => {
    onUpdateSettings({
      ...settings,
      providerModels: {
        ...settings.providerModels,
        [provider]: modelId,
      },
    });
    setProviderTests((prev) => ({ ...prev, [provider]: { status: 'idle' } }));
  };

  const handleFetchModels = async (
    provider: AiProviderKey,
    overrideSettings?: AppSettings,
  ) => {
    const activeSettings = overrideSettings || settings;
    setFetchingModels((prev) => ({ ...prev, [provider]: true }));
    try {
      const result = await fetchProviderModels(provider, activeSettings);
      setFetchedModels((prev) => ({ ...prev, [provider]: result.models }));
      if (result.ok) {
        setProviderTests((prev) => ({
          ...prev,
          [provider]:
            prev[provider]?.status === 'ok'
              ? prev[provider]
              : { status: 'ok', message: result.message },
        }));
      } else if (!overrideSettings) {
        setProviderTests((prev) => ({
          ...prev,
          [provider]: { status: 'error', message: result.message },
        }));
      }
    } finally {
      setFetchingModels((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const selectProvider = (provider: AiProviderKey) => {
    onUpdateSettings({
      ...settings,
      activeProvider: provider,
    });
    onToast(`Switched discovery engine to ${PROVIDER_META[provider].label}.`);
  };

  const handleTestProvider = async (
    provider: AiProviderKey,
    overrideSettings?: AppSettings,
  ) => {
    const activeSettings = overrideSettings || settings;
    setProviderTests((prev) => ({
      ...prev,
      [provider]: { status: 'testing', message: 'Testing connection...' },
    }));
    try {
      const result = await testProviderConnection(provider, activeSettings);
      if (
        result.ok &&
        result.resolvedModel &&
        activeSettings.providerModels[provider] !== result.resolvedModel
      ) {
        onUpdateSettings({
          ...activeSettings,
          providerModels: {
            ...activeSettings.providerModels,
            [provider]: result.resolvedModel,
          },
        });
      }
      setProviderTests((prev) => ({
        ...prev,
        [provider]: {
          status: result.ok ? 'ok' : 'error',
          message: result.ok
            ? `${result.message} · ${result.latencyMs}ms`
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
              Control which social apps power your Discovery Flow and connect your free Google Gemini key.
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
              Quick Lookup Apps
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai'}
              className={`seg-btn${activeTab === 'ai' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('ai')}
            >
              Google AI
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
                No social media sign-in or password is needed. Choose which 1-tap lookup buttons appear on your map spot cards to inspect extra photos and reviews on Google Maps, TikTok, Xiaohongshu, Instagram, or Facebook.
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
                              {enabled ? 'Shown on spot cards' : 'Hidden'}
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

          {activeTab === 'ai' && (() => {
            const geminiMeta = PROVIDER_META.gemini;
            const isGeminiActive = settings.activeProvider === 'gemini';
            const geminiKey = settings.providerKeys.gemini || '';
            const hasGeminiKey = isProviderConfigured('gemini', settings);
            const geminiModel = settings.providerModels.gemini || geminiMeta.defaultModel;
            const geminiTest = providerTests.gemini;
            const geminiVerified = geminiTest?.status === 'ok';
            const isKeyVisible = Boolean(revealedKeys.gemini);
            const isFetchingGemini = Boolean(fetchingModels.gemini);
            const isCustomGeminiModel = Boolean(customModelMode.gemini);
            const geminiModelOptions = Array.from(
              new Set([
                geminiModel,
                ...(fetchedModels.gemini || []),
                ...geminiMeta.suggestedModels,
              ].filter(Boolean)),
            );

            const stepBadgeStyle = (done: boolean): React.CSSProperties => ({
              width: 22,
              height: 22,
              borderRadius: '999px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              fontWeight: 700,
              flexShrink: 0,
              background: done ? 'var(--secondary)' : 'var(--accent-wash)',
              color: done ? '#FFFFFF' : 'var(--accent-deep)',
              border: done ? 'none' : '1px solid var(--border-subtle)',
            });

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Hero Guided Card: Google Gemini Free Key */}
                <div className={`settings-card${isGeminiActive ? ' is-active' : ''}`}>
                  <div className="settings-card-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>
                        Google Gemini (Free Key)
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        Free Tier · {geminiModel}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={isGeminiActive ? 'btn-primary' : 'btn-soft'}
                      style={{ height: 34, padding: '0 14px' }}
                      onClick={() => selectProvider('gemini')}
                    >
                      {isGeminiActive ? 'Active' : 'Use Gemini'}
                    </button>
                  </div>

                  {/* Step 1 */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingTop: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span style={stepBadgeStyle(hasGeminiKey)}>
                        {hasGeminiKey ? <Check size={13} strokeWidth={2.5} /> : '1'}
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>
                          Get a free key (no credit card)
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                          Sign in to Google AI Studio and click Create API key.
                        </div>
                      </div>
                    </div>
                    <a
                      href={geminiMeta.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-soft"
                      style={{
                        height: 32,
                        padding: '0 12px',
                        fontSize: 13,
                        textDecoration: 'none',
                        flexShrink: 0,
                      }}
                    >
                      <span>Open Google AI Studio</span>
                      <ExternalLink size={12} strokeWidth={2} />
                    </a>
                  </div>

                  {/* Step 2 */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span style={stepBadgeStyle(hasGeminiKey)}>
                        {hasGeminiKey ? <Check size={13} strokeWidth={2.5} /> : '2'}
                      </span>
                      <label
                        className="field-label"
                        htmlFor="key-gemini"
                        style={{ marginBottom: 0, fontSize: 14 }}
                      >
                        Paste your key below {hasGeminiKey ? '(saved on this device)' : '(auto-activates & verifies)'}
                      </label>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        id="key-gemini"
                        className="cute-input"
                        type={isKeyVisible ? 'text' : 'password'}
                        value={geminiKey}
                        onChange={(e) => setProviderKey('gemini', e.target.value)}
                        placeholder={geminiMeta.keyPlaceholder}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ height: 34, padding: '0 9px', flexShrink: 0 }}
                        aria-label={isKeyVisible ? 'Hide Gemini API key' : 'Show Gemini API key'}
                        onClick={() =>
                          setRevealedKeys((prev) => ({ ...prev, gemini: !prev.gemini }))
                        }
                      >
                        {isKeyVisible ? (
                          <EyeOff size={14} strokeWidth={1.9} />
                        ) : (
                          <Eye size={14} strokeWidth={1.9} />
                        )}
                      </button>
                      {geminiKey.length > 0 && (
                        <button
                          type="button"
                          className="btn-soft"
                          style={{ height: 34, padding: '0 9px', flexShrink: 0 }}
                          aria-label="Clear Gemini API key"
                          onClick={() => clearProviderKey('gemini')}
                        >
                          <Trash2 size={14} strokeWidth={1.9} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <span style={stepBadgeStyle(geminiVerified)}>
                          {geminiVerified ? <Check size={13} strokeWidth={2.5} /> : '3'}
                        </span>
                        <label
                          className="field-label"
                          htmlFor="model-gemini"
                          style={{ marginBottom: 0, fontSize: 14 }}
                        >
                          Pick a model &amp; verify
                        </label>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="step-url-link"
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                          }}
                          onClick={() =>
                            setCustomModelMode((prev) => ({
                              ...prev,
                              gemini: !prev.gemini,
                            }))
                          }
                        >
                          <span>{isCustomGeminiModel ? 'Use list' : 'Custom ID'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn-soft"
                          style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                          disabled={isFetchingGemini}
                          onClick={() => void handleFetchModels('gemini')}
                        >
                          <RefreshCw
                            size={12}
                            strokeWidth={2}
                            className={isFetchingGemini ? 'spin-icon' : undefined}
                          />
                          <span>{isFetchingGemini ? 'Loading...' : 'Fetch Models'}</span>
                        </button>
                      </div>
                    </div>

                    {isCustomGeminiModel ? (
                      <input
                        id="model-gemini"
                        className="cute-input"
                        type="text"
                        value={geminiModel}
                        onChange={(e) => setProviderModel('gemini', e.target.value)}
                        placeholder={geminiMeta.defaultModel}
                      />
                    ) : (
                      <select
                        id="model-gemini"
                        className="cute-input"
                        value={geminiModel}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setCustomModelMode((prev) => ({ ...prev, gemini: true }));
                          } else {
                            setProviderModel('gemini', e.target.value);
                          }
                        }}
                      >
                        {geminiModelOptions.map((modelId) => (
                          <option key={modelId} value={modelId}>
                            {modelId}
                          </option>
                        ))}
                        <option value="__custom__">Custom model ID...</option>
                      </select>
                    )}

                    <div className="provider-test-row">
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ height: 32, padding: '0 13px', fontSize: 13.5 }}
                        disabled={geminiTest?.status === 'testing'}
                        onClick={() => void handleTestProvider('gemini')}
                      >
                        {geminiTest?.status === 'testing' ? (
                          <Loader2 size={13} strokeWidth={2} className="spin-icon" />
                        ) : null}
                        <span>
                          {geminiTest?.status === 'testing' ? 'Testing...' : 'Test Connection'}
                        </span>
                      </button>

                      {geminiTest &&
                        geminiTest.status !== 'idle' &&
                        geminiTest.status !== 'testing' && (
                          <span
                            className={`test-status-pill${geminiTest.status === 'ok' ? ' is-ok' : ' is-err'}`}
                          >
                            {geminiTest.status === 'ok' ? (
                              <CheckCircle2
                                size={13}
                                strokeWidth={2.2}
                                style={{ flexShrink: 0 }}
                              />
                            ) : (
                              <AlertCircle
                                size={13}
                                strokeWidth={2.2}
                                style={{ flexShrink: 0 }}
                              />
                            )}
                            <span>{geminiTest.message}</span>
                          </span>
                        )}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '8px 11px',
                      borderRadius: 10,
                      background: 'var(--secondary-wash)',
                      color: 'var(--secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    <ShieldCheck size={15} strokeWidth={2} style={{ flexShrink: 0 }} />
                    <span>
                      Your key stays strictly on this device — never sent to our servers ($0 cost).
                    </span>
                  </div>
                </div>

                {/* Compact Secondary Card: Free Live Map Search */}
                <div
                  className={`settings-card${settings.activeProvider === 'demo' ? ' is-active' : ''}`}
                >
                  <div className="settings-card-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>
                        Free Live Map Search (No Key Needed)
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        Instant OpenStreetMap venue discovery around your city without an AI key.
                      </div>
                    </div>
                    <button
                      type="button"
                      className={settings.activeProvider === 'demo' ? 'btn-primary' : 'btn-soft'}
                      style={{ height: 34, padding: '0 13px', flexShrink: 0 }}
                      onClick={() => selectProvider('demo')}
                    >
                      {settings.activeProvider === 'demo' ? 'Active' : 'Use Free Search'}
                    </button>
                  </div>
                </div>

                {/* Collapsible 2-Phone Live Sync (Optional Firebase Spark Free) */}
                <div className={`settings-card${syncMode === 'firebase' ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setShowSyncSetup((v) => !v)}
                    aria-expanded={showSyncSetup}
                    style={{
                      width: '100%',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        className="collectible-icon"
                        style={{ width: 32, height: 32, borderRadius: 10 }}
                      >
                        <Radio size={15} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--ink-primary)' }}>
                          2-Phone Live Sync (Optional Firebase Spark Free)
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                          {syncMode === 'firebase'
                            ? 'Firebase Spark Live Sync active'
                            : 'Multi-tab sync active · Click to configure 2-phone room sync'}
                        </div>
                      </div>
                    </div>
                    {showSyncSetup ? (
                      <ChevronDown size={16} strokeWidth={2} style={{ color: 'var(--ink-secondary)' }} />
                    ) : (
                      <ChevronRight size={16} strokeWidth={2} style={{ color: 'var(--ink-secondary)' }} />
                    )}
                  </button>

                  {showSyncSetup && (
                    <>
                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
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
                    </>
                  )}
                </div>
              </div>
            );
          })()}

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
