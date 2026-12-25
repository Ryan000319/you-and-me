import React, { useEffect, useRef } from 'react';
import { X, ShieldCheck, Palette, Type } from 'lucide-react';
import type {
  AppSettings,
  FontPairingKey,
  ThemeKey,
} from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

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
      <div className="modal-box" style={{ width: '100%', maxHeight: '100%' }}>
        <div className="modal-head">
          <div>
            <h2 id="settingsModalTitle" className="modal-title">
              Settings
            </h2>
            <p className="modal-sub">
              Customize your theme and font pairing for tonight’s date.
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

        <div className="modal-body">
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
        </div>
      </div>
    </dialog>
  );
};
