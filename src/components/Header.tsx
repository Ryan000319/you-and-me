import React from 'react';
import { Monitor, Smartphone, SlidersHorizontal, Type } from 'lucide-react';
import type { AiProviderKey, FontPairingKey, ThemeKey } from '../types';

interface HeaderProps {
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  viewMode: 'desktop' | 'mobile';
  activeProvider: AiProviderKey;
  onThemeChange: (theme: ThemeKey) => void;
  onFontChange: (font: FontPairingKey) => void;
  onViewModeChange: (mode: 'desktop' | 'mobile') => void;
  onOpenSettings: () => void;
}

const PROVIDER_LABELS: Record<AiProviderKey, string> = {
  demo: 'Live Map Search',
  gemini: 'Gemini',
  openrouter: 'OpenRouter',
  openai: 'ChatGPT',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

const THEMES: { key: ThemeKey; label: string; dotClass: string }[] = [
  { key: 'patisserie', label: 'Blush Patisserie', dotClass: 'dot-patisserie' },
  { key: 'peach', label: 'Peach Milk & Honey', dotClass: 'dot-peach' },
  { key: 'lavender', label: 'Starlit Lavender', dotClass: 'dot-lavender' },
];

const FONTS: { key: FontPairingKey; label: string }[] = [
  { key: 'quicksand', label: 'Quicksand' },
  { key: 'fredoka', label: 'Fredoka' },
  { key: 'mplus', label: 'M PLUS' },
];

export const Header: React.FC<HeaderProps> = ({
  theme,
  fontPairing,
  viewMode,
  activeProvider,
  onThemeChange,
  onFontChange,
  onViewModeChange,
  onOpenSettings,
}) => {
  return (
    <header className="top-bar">
      <div className="brand-lockup">
        <div className="brand-medallion">
          <img
            src="/images/brand-emblem.png"
            alt="You and Me emblem"
            className="brand-emblem-img"
          />
        </div>
        <span className="brand-wordmark">You &amp; Me</span>
      </div>

      <div className="header-controls">
        {/* Theme Switcher */}
        <div className="segmented" role="group" aria-label="Color Theme">
          {THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`seg-btn${theme === t.key ? ' is-active' : ''}`}
              onClick={() => onThemeChange(t.key)}
            >
              <span className={`theme-dot ${t.dotClass}`} aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Live Rounded Font Switcher */}
        <div className="segmented" role="group" aria-label="Font Pairing">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              paddingLeft: 8,
              paddingRight: 4,
              color: 'var(--ink-tertiary)',
            }}
            aria-hidden="true"
          >
            <Type size={15} strokeWidth={1.75} />
          </span>
          {FONTS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`seg-btn${fontPairing === f.key ? ' is-active' : ''}`}
              onClick={() => onFontChange(f.key)}
            >
              <span>{f.label}</span>
            </button>
          ))}
        </div>

        {/* Desktop / iOS Mobile Toggle */}
        <div className="segmented" role="group" aria-label="Viewport Mode">
          <button
            type="button"
            className={`seg-btn${viewMode === 'desktop' ? ' is-active' : ''}`}
            onClick={() => onViewModeChange('desktop')}
          >
            <Monitor size={15} strokeWidth={1.75} />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            className={`seg-btn${viewMode === 'mobile' ? ' is-active' : ''}`}
            onClick={() => onViewModeChange('mobile')}
          >
            <Smartphone size={15} strokeWidth={1.75} />
            <span>iOS</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        className="settings-trigger"
        onClick={onOpenSettings}
        aria-label="Open Settings"
      >
        <span className="live-dot" aria-hidden="true" />
        <span>{PROVIDER_LABELS[activeProvider]}</span>
        <SlidersHorizontal size={15} strokeWidth={1.75} />
        <span>Settings</span>
      </button>
    </header>
  );
};
