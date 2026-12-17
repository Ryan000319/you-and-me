import React from 'react';
import { X, Copy, Users, Radio, SlidersHorizontal } from 'lucide-react';
import type { SyncMode } from '../services/roomSync';
import type { DateThread } from '../types';
import { buildTableShareUrl } from '../utils/inviteUrl';

interface InviteTableModalProps {
  thread: DateThread;
  allowGuestAiPrompts: boolean;
  syncMode: SyncMode;
  roomActive: boolean;
  participants: string[];
  onToggleAllowGuestAi: (allow: boolean) => void;
  onStartLiveRoom: () => void;
  onOpenSyncSettings: () => void;
  onSimulatePartnerJoin: () => void;
  onCopySuccess: (message: string) => void;
  onClose: () => void;
}

export const InviteTableModal: React.FC<InviteTableModalProps> = ({
  thread,
  allowGuestAiPrompts,
  syncMode,
  roomActive,
  participants,
  onToggleAllowGuestAi,
  onStartLiveRoom,
  onOpenSyncSettings,
  onSimulatePartnerJoin,
  onCopySuccess,
  onClose,
}) => {
  const roomCode = thread.roomCode || 'YNM-482';
  const shareUrl = buildTableShareUrl({
    slug: thread.roomSlug || 'table-live',
    roomCode,
    hostName: 'You',
    threadTitle: thread.title,
    allowGuestAiPrompts,
    placeIds: thread.activePlaceIds,
  });

  const copyText = (text: string, label: string) => {
    if (!roomActive) {
      onStartLiveRoom();
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onCopySuccess(label);
  };

  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inviteTableHeading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box is-sm">
        <div className="modal-head">
          <div>
            <h2 id="inviteTableHeading" className="modal-title">
              Invite to Table
            </h2>
            <p className="modal-sub">
              Plan this map and chat together with zero sign-up required.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Invite to Table"
          >
            <X size={16} strokeWidth={1.85} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 14 }}>
          <div
            className="settings-card"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <Radio size={16} strokeWidth={2} style={{ color: 'var(--secondary)', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                  {syncMode === 'firebase'
                    ? 'Firebase Spark Live Sync active'
                    : 'Same-browser multi-tab sync active'}
                </div>
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {roomActive
                    ? `Live table active · ${Math.max(participants.length, 1)} at table`
                    : 'Copy the link below to open in a second tab or phone'}
                </div>
              </div>
            </div>
            {syncMode !== 'firebase' && (
              <button
                type="button"
                className="btn-soft"
                style={{ height: 32, padding: '0 10px', fontSize: 12.5, flexShrink: 0 }}
                onClick={onOpenSyncSettings}
              >
                <SlidersHorizontal size={13} strokeWidth={1.9} />
                <span>2-Phone Sync</span>
              </button>
            )}
          </div>

          <div>
            <span className="field-label">Private Table Link</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 8px 7px 12px',
                borderRadius: 12,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <span
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 13.5,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {shareUrl}
              </span>
              <button
                type="button"
                className="btn-soft"
                style={{ height: 34, padding: '0 12px' }}
                onClick={() => copyText(shareUrl, 'Private table link copied.')}
              >
                <Copy size={14} strokeWidth={1.85} />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div
            className="settings-card"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div>
              <span className="field-label" style={{ marginBottom: 1 }}>
                Table Code
              </span>
              <div
                className="tabular"
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: 'var(--accent)',
                }}
              >
                {roomCode}
              </div>
            </div>
            <button
              type="button"
              className="btn-soft"
              style={{ height: 34 }}
              onClick={() => copyText(roomCode, `Table code ${roomCode} copied.`)}
            >
              Copy Code
            </button>
          </div>

          <div
            className="settings-card"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Allow guest to prompt AI</div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Guests can ask Concierge using your active AI model
              </div>
            </div>
            <label className="toggle-switch" aria-label="Allow guest to prompt AI">
              <input
                type="checkbox"
                checked={allowGuestAiPrompts}
                onChange={(e) => onToggleAllowGuestAi(e.target.checked)}
              />
              <span className="toggle-track" />
            </label>
          </div>

          <div
            style={{
              paddingTop: 12,
              borderTop: '1px dashed var(--border-hairline)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
              Try a live 3-way co-planning preview with Maya joining your table and prompting Concierge.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={onSimulatePartnerJoin}
            >
              <Users size={16} strokeWidth={2} />
              <span>Simulate Partner Joining</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
