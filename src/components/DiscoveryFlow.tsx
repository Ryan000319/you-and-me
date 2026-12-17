import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Search,
  MapPin,
  Bookmark,
  Music2,
  Camera,
  Globe,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { DiscoveryStep, DiscoveryTrace } from '../types';

interface DiscoveryFlowProps {
  trace: DiscoveryTrace;
  isLive?: boolean;
}

function renderStepIcon(step: DiscoveryStep) {
  if (step.status === 'done') {
    return <Check size={14} strokeWidth={2.4} />;
  }
  if (step.status === 'scanning') {
    return <Loader2 size={14} strokeWidth={2.2} />;
  }
  if (step.source === 'maps') return <MapPin size={13} strokeWidth={1.85} />;
  if (step.source === 'xhs') return <Bookmark size={13} strokeWidth={1.85} />;
  if (step.source === 'tiktok') return <Music2 size={13} strokeWidth={1.85} />;
  if (step.source === 'instagram') return <Camera size={13} strokeWidth={1.85} />;
  if (step.source === 'facebook') return <Globe size={13} strokeWidth={1.85} />;
  if (step.source === 'parser') return <Search size={13} strokeWidth={1.85} />;
  return <Sparkles size={13} strokeWidth={1.85} />;
}

export const DiscoveryFlow: React.FC<DiscoveryFlowProps> = ({ trace, isLive = false }) => {
  const [expanded, setExpanded] = useState<boolean>(isLive);

  useEffect(() => {
    if (isLive) setExpanded(true);
  }, [isLive]);

  const appStepsCount = trace.steps.filter(
    (s) => s.source !== 'parser' && s.source !== 'consensus'
  ).length;
  const seconds = (Math.max(trace.durationMs, 400) / 1000).toFixed(1);
  const allDone = !isLive && trace.steps.every((s) => s.status === 'done');

  return (
    <div className="discovery-card" aria-live="polite">
      <button
        type="button"
        className="discovery-toggle"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <span className="discovery-toggle-left">
          <span className={`discovery-pulse${allDone ? ' is-done' : ''}`} aria-hidden="true" />
          <span className="tabular">
            {isLive
              ? `Scanning ${appStepsCount} connected ${appStepsCount === 1 ? 'app' : 'apps'}...`
              : `Explored ${appStepsCount} ${appStepsCount === 1 ? 'app' : 'apps'} · ${trace.totalSignals} signals · ${seconds}s`}
          </span>
        </span>
        {expanded ? (
          <ChevronUp size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
        ) : (
          <ChevronDown size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
        )}
      </button>

      {expanded && (
        <div className="discovery-body">
          {trace.parsedTags.length > 0 && (
            <div className="parsed-tags-row" aria-label="Parsed cravings">
              {trace.parsedTags.map((tag) => (
                <span key={tag} className="parsed-tag">
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="discovery-steps">
            {trace.steps.map((step) => (
              <div key={step.id} className={`discovery-step is-${step.status}`}>
                <span className="step-status-ring" aria-hidden="true">
                  {renderStepIcon(step)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="step-headline">{step.headline}</div>
                  <div className="step-detail">{step.detail}</div>
                </div>
                <div className="step-count-col">
                  <span className="step-count-pill tabular">{step.countLabel}</span>
                  {step.url && step.status === 'done' && (
                    <a
                      href={step.url}
                      target="_blank"
                      rel="noreferrer"
                      className="step-url-link"
                    >
                      <span>Source</span>
                      <ExternalLink size={12} strokeWidth={2} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {trace.consensusSummary && (
            <div className="discovery-consensus-foot">
              <Check size={15} strokeWidth={2.4} style={{ flexShrink: 0 }} />
              <span>{trace.consensusSummary}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
