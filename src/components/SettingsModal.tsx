import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  Palette,
  Type,
  Sparkles,
  Smartphone,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Radio,
} from 'lucide-react';
import {
  PROVIDER_META,
  fetchProviderModels,
  isProviderConfigured,
  testProviderConnection,
} from '../services/aiService';
import {
  clearFirebaseConfig,
  loadFirebaseConfig,
  saveFirebaseConfig,
  type FirebaseWebConfig,
} from '../services/storage';
import type {
  AppSettings,
  FontPairingKey,
  ThemeKey,
} from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  initialTab?: 'style' | 'ai';
  onUpdateSettings: (next: AppSettings) => void;
  onToast?: (msg: string) => void;
  onClose: () => void;
}

interface StatusFeedback {
  ok: boolean;
  message: string;
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  );
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  initialTab = 'style',
  onUpdateSettings,
  onToast,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [activeTab, setActiveTab] = useState<'style' | 'ai'>(initialTab);
  const isStandalone = useMemo(() => detectStandaloneMode(), []);

  // Gemini Custom AI Twist state
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiModels, setGeminiModels] = useState<string[]>(() => {
    const current = settings.providerModels?.gemini;
    const base = PROVIDER_META.gemini.suggestedModels;
    return current && !base.includes(current) ? [current, ...base] : base;
  });
  const [geminiTesting, setGeminiTesting] = useState(false);
  const [geminiFetchingModels, setGeminiFetchingModels] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState<StatusFeedback | null>(null);

  // Optional Firebase Live Sync state
  const initialFirebase = useMemo(() => loadFirebaseConfig(), []);
  const [firebaseOpen, setFirebaseOpen] = useState(false);
  const [fbApiKey, setFbApiKey] = useState(initialFirebase?.apiKey || '');
  const [fbProjectId, setFbProjectId] = useState(initialFirebase?.projectId || '');
  const [fbAppId, setFbAppId] = useState(initialFirebase?.appId || '');
  const [fbAuthDomain, setFbAuthDomain] = useState(initialFirebase?.authDomain || '');
  const [firebaseConfigured, setFirebaseConfigured] = useState(() => Boolean(initialFirebase));
  const [firebaseTesting, setFirebaseTesting] = useState(false);
  const [firebaseStatus, setFirebaseStatus] = useState<StatusFeedback | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [onClose]);

  const geminiKey = settings.providerKeys?.gemini || '';
  const geminiModel =
    settings.providerModels?.gemini || PROVIDER_META.gemini.defaultModel;
  const geminiReady = isProviderConfigured('gemini', settings);

  const handleGeminiKeyChange = (value: string) => {
    setGeminiStatus(null);
    onUpdateSettings({
      ...settings,
      providerKeys: {
        ...settings.providerKeys,
        gemini: value,
      },
    });
  };

  const handleClearGeminiKey = () => {
    setGeminiStatus(null);
    const nextKeys = { ...settings.providerKeys };
    delete nextKeys.gemini;
    onUpdateSettings({
      ...settings,
      providerKeys: nextKeys,
    });
    onToast?.('Gemini API key cleared.');
  };

  const handleGeminiModelChange = (model: string) => {
    setGeminiStatus(null);
    onUpdateSettings({
      ...settings,
      providerModels: {
        ...settings.providerModels,
        gemini: model,
      },
    });
  };

  const handleTestGemini = async () => {
    setGeminiTesting(true);
    setGeminiStatus(null);
    try {
      const res = await testProviderConnection('gemini', settings);
      if (res.ok && res.resolvedModel && res.resolvedModel !== geminiModel) {
        setGeminiModels((prev) =>
          prev.includes(res.resolvedModel!) ? prev : [res.resolvedModel!, ...prev]
        );
        onUpdateSettings({
          ...settings,
          providerModels: {
            ...settings.providerModels,
            gemini: res.resolvedModel,
          },
        });
      }
      const label = res.latencyMs > 0 ? `${res.message} (${res.latencyMs}ms)` : res.message;
      setGeminiStatus({ ok: res.ok, message: label });
      onToast?.(res.ok ? 'Gemini connected!' : res.message);
    } finally {
      setGeminiTesting(false);
    }
  };

  const handleRefreshGeminiModels = async () => {
    setGeminiFetchingModels(true);
    setGeminiStatus(null);
    try {
      const res = await fetchProviderModels('gemini', settings);
      if (res.models.length > 0) {
        setGeminiModels(res.models);
      }
      setGeminiStatus({ ok: res.ok, message: res.message });
    } finally {
      setGeminiFetchingModels(false);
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
    const cfg = buildDraftFirebaseConfig();
    if (!cfg) {
      setFirebaseStatus({
        ok: false,
        message: 'Enter API Key, Project ID, and App ID to save Firebase Sync.',
      });
      return;
    }
    saveFirebaseConfig(cfg);
    setFbAuthDomain(cfg.authDomain);
    setFirebaseConfigured(Boolean(loadFirebaseConfig()));
    setFirebaseStatus({
      ok: true,
      message: `Saved Firebase config for "${cfg.projectId}" on this device.`,
    });
    onToast?.('Firebase sync config saved.');
  };

  const handleTestFirebase = async () => {
    const cfg = buildDraftFirebaseConfig();
    if (!cfg) {
      setFirebaseStatus({
        ok: false,
        message: 'Enter API Key, Project ID, and App ID first to test.',
      });
      return;
    }
    setFirebaseTesting(true);
    setFirebaseStatus(null);
    try {
      const { testFirebaseConnection } = await import('../services/roomSync');
      const res = await testFirebaseConnection(cfg);
      const label = res.latencyMs > 0 ? `${res.message} (${res.latencyMs}ms)` : res.message;
      setFirebaseStatus({ ok: res.ok, message: label });
      onToast?.(res.ok ? 'Firebase sync verified!' : res.message);
    } finally {
      setFirebaseTesting(false);
    }
  };

  const handleClearFirebase = () => {
    clearFirebaseConfig();
    setFbApiKey('');
    setFbProjectId('');
    setFbAppId('');
    setFbAuthDomain('');
    setFirebaseConfigured(Boolean(loadFirebaseConfig()));
    setFirebaseStatus({ ok: true, message: 'Firebase sync config cleared.' });
    onToast?.('Firebase sync config cleared.');
  };

  return (
    <dialog
      ref={dialogRef}
      className="native-modal-dialog is-md"
      aria-labelledby="settingsModalTitle"
      onPointerDown={(e) => {
        pressedOutsideRef.current = e.target === dialogRef.current;
      }}
      onClick={(e) => {
        if (pressedOutsideRef.current && e.target === dialogRef.current) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="modal-box" style={{ width: '100%', maxHeight: '100%', minHeight: 0 }}>
        <div className="modal-head">
          <div>
            <h2 id="settingsModalTitle" className="modal-title">
              Settings
            </h2>
            <p className="modal-sub">
              Personalize your look, or optionally connect free AI date twists.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Settings"
          >
            <X size={16} strokeWidth={1.85} aria-hidden="true" />
          </button>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div
          style={{
            padding: '10px 22px 0',
            flexShrink: 0,
          }}
        >
          <div
            className="segmented"
            role="tablist"
            aria-label="Settings sections"
            style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'style'}
              className={`seg-btn${activeTab === 'style' ? ' is-active' : ''}`}
              style={{ minHeight: 38 }}
              onClick={() => setActiveTab('style')}
            >
              Look &amp; Feel
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai'}
              className={`seg-btn${activeTab === 'ai' ? ' is-active' : ''}`}
              style={{ minHeight: 38 }}
              onClick={() => setActiveTab('ai')}
            >
              AI &amp; Sync
            </button>
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'style' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <div
                  className="field-label"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Palette size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Color Theme</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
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
                      aria-pressed={settings.theme === k}
                      className={settings.theme === k ? 'btn-primary' : 'btn-soft'}
                      style={{ minHeight: 44 }}
                      onClick={() => onUpdateSettings({ ...settings, theme: k })}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  className="field-label"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Type size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Font Style</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {(
                    [
                      ['quicksand', 'Quicksand (Cozy)'],
                      ['fredoka', 'Fredoka (Playful)'],
                      ['mplus', 'M PLUS Rounded (Cafe)'],
                    ] as [FontPairingKey, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={settings.fontPairing === k}
                      className={
                        settings.fontPairing === k ? 'btn-primary' : 'btn-soft'
                      }
                      style={{ minHeight: 44 }}
                      onClick={() =>
                        onUpdateSettings({ ...settings, fontPairing: k })
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Add to iPhone Home Screen Card */}
              <div className="settings-card">
                <div className="settings-card-row">
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 700,
                      fontSize: 14.5,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <Smartphone size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    <span>Add to iPhone Home Screen</span>
                  </div>
                  {isStandalone && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--secondary)',
                      }}
                    >
                      <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                      <span>Installed</span>
                    </span>
                  )}
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  {isStandalone
                    ? 'You are already running You & Me in full-screen Home Screen app mode.'
                    : 'On iPhone Safari, tap Share \u2192 Add to Home Screen for full-screen app mode.'}
                </p>
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--secondary-wash)',
                  color: 'var(--secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                <ShieldCheck size={16} strokeWidth={2} style={{ flexShrink: 0 }} aria-hidden="true" />
                <span>
                  100% private &amp; zero-setup — plans, Polaroids, and preferences stay on your device.
                </span>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Custom AI Date Twists (Optional · Free Gemini Key) */}
              <div className={`settings-card${geminiReady ? ' is-active' : ''}`}>
                <div className="settings-card-row">
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 700,
                      fontSize: 15,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <Sparkles size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    <span>Custom AI Date Twists</span>
                  </div>
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 700,
                      background: geminiReady ? 'var(--secondary-wash)' : 'var(--surface-card)',
                      color: geminiReady ? 'var(--secondary)' : 'var(--ink-secondary)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    {geminiReady ? 'Key Saved' : 'Optional · Free Gemini Key'}
                  </span>
                </div>

                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  Powers custom &ldquo;AI twist&rdquo; date ideas inside &ldquo;It&rsquo;s a Date!&rdquo; using your own free Google AI Studio key. The entire app works 100% free without it.
                </p>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <label className="field-label" htmlFor="geminiApiKeyInput" style={{ marginBottom: 0 }}>
                      Gemini API Key
                    </label>
                    <a
                      href={PROVIDER_META.gemini.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="simple-quiet-link"
                      style={{ fontSize: 12.5 }}
                    >
                      <span>Get free key</span>
                      <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
                    </a>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      id="geminiApiKeyInput"
                      type={showGeminiKey ? 'text' : 'password'}
                      className="cute-input"
                      style={{ flex: 1, minHeight: 42 }}
                      placeholder={PROVIDER_META.gemini.keyPlaceholder}
                      value={geminiKey}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(e) => handleGeminiKeyChange(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ minHeight: 42, padding: '0 10px' }}
                      aria-label={showGeminiKey ? 'Hide Gemini API key' : 'Show Gemini API key'}
                      onClick={() => setShowGeminiKey((v) => !v)}
                    >
                      {showGeminiKey ? (
                        <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Eye size={15} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                    {geminiKey.trim().length > 0 && (
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ minHeight: 42, padding: '0 10px' }}
                        aria-label="Clear Gemini API key"
                        onClick={handleClearGeminiKey}
                      >
                        <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <label className="field-label" htmlFor="geminiModelSelect" style={{ marginBottom: 0 }}>
                      Model
                    </label>
                    <button
                      type="button"
                      className="simple-quiet-link"
                      style={{ fontSize: 12.5 }}
                      disabled={geminiFetchingModels || !geminiReady}
                      onClick={() => void handleRefreshGeminiModels()}
                    >
                      <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                      <span>{geminiFetchingModels ? 'Loading…' : 'Refresh list'}</span>
                    </button>
                  </div>
                  <select
                    id="geminiModelSelect"
                    className="cute-input"
                    style={{ width: '100%', minHeight: 42 }}
                    value={geminiModel}
                    onChange={(e) => handleGeminiModelChange(e.target.value)}
                  >
                    {Array.from(new Set([geminiModel, ...geminiModels])).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ minHeight: 42 }}
                    disabled={geminiTesting || !geminiReady}
                    onClick={() => void handleTestGemini()}
                  >
                    <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{geminiTesting ? 'Testing…' : 'Test Connection'}</span>
                  </button>
                </div>

                {geminiStatus && (
                  <p
                    role="status"
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: geminiStatus.ok ? 'var(--secondary)' : 'var(--accent)',
                    }}
                  >
                    {geminiStatus.message}
                  </p>
                )}
              </div>

              {/* Optional Collapsible Live 2-Phone Sync (Firebase Spark) */}
              <div className="settings-card">
                <button
                  type="button"
                  className="settings-card-row"
                  aria-expanded={firebaseOpen}
                  style={{ width: '100%', textAlign: 'left', padding: 0 }}
                  onClick={() => setFirebaseOpen((v) => !v)}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 700,
                      fontSize: 14.5,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <Radio size={15} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    <span>Live 2-Phone Sync (Optional · Firebase Spark)</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {firebaseConfigured && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          background: 'var(--secondary-wash)',
                          color: 'var(--secondary)',
                        }}
                      >
                        Active
                      </span>
                    )}
                    {firebaseOpen ? (
                      <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                </button>

                <p style={{ fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  Shareable 2-phone vote &amp; surprise invite links work automatically with zero setup. Only add Firebase Spark credentials if you want live Firestore rooms.
                </p>

                {firebaseOpen && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
                    <div>
                      <label className="field-label" htmlFor="fbApiKey">
                        API Key
                      </label>
                      <input
                        id="fbApiKey"
                        type="text"
                        className="cute-input"
                        style={{ width: '100%', minHeight: 40 }}
                        placeholder="AIzaSy..."
                        value={fbApiKey}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(e) => setFbApiKey(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div>
                        <label className="field-label" htmlFor="fbProjectId">
                          Project ID
                        </label>
                        <input
                          id="fbProjectId"
                          type="text"
                          className="cute-input"
                          style={{ width: '100%', minHeight: 40 }}
                          placeholder="my-date-app"
                          value={fbProjectId}
                          autoComplete="off"
                          spellCheck={false}
                          onChange={(e) => setFbProjectId(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="fbAuthDomain">
                          Auth Domain
                        </label>
                        <input
                          id="fbAuthDomain"
                          type="text"
                          className="cute-input"
                          style={{ width: '100%', minHeight: 40 }}
                          placeholder="project.firebaseapp.com"
                          value={fbAuthDomain}
                          autoComplete="off"
                          spellCheck={false}
                          onChange={(e) => setFbAuthDomain(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="fbAppId">
                        App ID
                      </label>
                      <input
                        id="fbAppId"
                        type="text"
                        className="cute-input"
                        style={{ width: '100%', minHeight: 40 }}
                        placeholder="1:123456789:web:abcdef"
                        value={fbAppId}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(e) => setFbAppId(e.target.value)}
                      />
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ minHeight: 40 }}
                        onClick={handleSaveFirebase}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ minHeight: 40 }}
                        disabled={firebaseTesting}
                        onClick={() => void handleTestFirebase()}
                      >
                        {firebaseTesting ? 'Testing…' : 'Test'}
                      </button>
                      {(firebaseConfigured || fbApiKey || fbProjectId || fbAppId) && (
                        <button
                          type="button"
                          className="btn-soft"
                          style={{ minHeight: 40 }}
                          onClick={handleClearFirebase}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {firebaseStatus && (
                      <p
                        role="status"
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: firebaseStatus.ok ? 'var(--secondary)' : 'var(--accent)',
                        }}
                      >
                        {firebaseStatus.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
