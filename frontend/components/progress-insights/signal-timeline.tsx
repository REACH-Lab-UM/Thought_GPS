import Image from "next/image";
import { ChevronRight } from "lucide-react";

import { SignalDetail } from "@/components/progress-insights/signal-detail";
import { Badge } from "@/components/ui/badge";
import type { ProgressSignal, SignalStatus } from "@/lib/types";

// Timeline list for progress signals; selection controls whether detail is shown.
export function SignalTimeline({
  activeHighlightId,
  highlightsVisible,
  onHighlightVisibilityChange,
  onSelectHighlight,
  onSelect,
  onSaveFeedback,
  selectedSignalId,
  signals,
  tourActiveTargetId,
}: {
  activeHighlightId: string | null;
  highlightsVisible: boolean;
  onHighlightVisibilityChange: (visible: boolean) => void;
  onSelectHighlight: (highlightId: string) => void;
  onSelect: (id: number) => void;
  onSaveFeedback: (
    highlightId: string,
    status: Exclude<SignalStatus, "new">,
    note: string,
  ) => Promise<void>;
  selectedSignalId: number | null;
  signals: ProgressSignal[];
  tourActiveTargetId?: string;
}) {
  return (
    <div className="signal-layout">
      {signals.map((signal, index) => (
        <SignalTimelineRow
          key={signal.id}
          activeHighlightId={activeHighlightId}
          highlightsVisible={highlightsVisible}
          onHighlightVisibilityChange={onHighlightVisibilityChange}
          onSelectHighlight={onSelectHighlight}
          onSelect={onSelect}
          onSaveFeedback={onSaveFeedback}
          selected={signal.id === selectedSignalId}
          signal={signal}
          tourTargetId={index === 0 ? "progress-card-folded" : undefined}
          tourActiveTargetId={tourActiveTargetId}
        />
      ))}
    </div>
  );
}

function SignalTimelineRow({
  activeHighlightId,
  highlightsVisible,
  onHighlightVisibilityChange,
  onSelectHighlight,
  onSelect,
  onSaveFeedback,
  selected,
  signal,
  tourTargetId,
  tourActiveTargetId,
}: {
  activeHighlightId: string | null;
  highlightsVisible: boolean;
  onHighlightVisibilityChange: (visible: boolean) => void;
  onSelectHighlight: (highlightId: string) => void;
  onSelect: (id: number) => void;
  onSaveFeedback: (
    highlightId: string,
    status: Exclude<SignalStatus, "new">,
    note: string,
  ) => Promise<void>;
  selected: boolean;
  signal: ProgressSignal;
  tourTargetId?: string;
  tourActiveTargetId?: string;
}) {
  return (
    <div
      className={[
        "signal-row",
        signal.present ? "" : "empty",
        selected ? "selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="signal-planet-slot" aria-hidden="true">
        <Image
          alt=""
          className="rail-planet"
          height={72}
          src={signal.planet}
          width={72}
        />
      </div>
      <div
        className={[
          "signal-card",
          `signal-tone-${signal.cardId}`,
          signal.present ? "" : "empty",
          selected ? "active" : "",
          signal.isLatest ? "insight-current" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        data-progress-card-id={signal.cardId}
        data-tour-id={tourTargetId}
      >
        <button
          aria-expanded={selected}
          className="signal-card-header"
          onClick={() => onSelect(signal.id)}
          type="button"
        >
          <span className="signal-copy">
            <span className="signal-title-row">
              <span className="signal-color-dot" aria-hidden="true" />
              <span className="signal-title">
                <strong>{signal.title}</strong>
                {signal.therapyTerm && (
                  <span className="signal-title-term"> - {signal.therapyTerm}</span>
                )}
              </span>
              {signal.badge && <Badge className="signal-count-badge">{signal.badge}</Badge>}
            </span>
            <small>{toSecondPerson(signal.description)}</small>
          </span>
          <span className="signal-toggle" aria-hidden="true">
            <ChevronRight
              className={selected ? "signal-chevron open" : "signal-chevron"}
              size={20}
            />
          </span>
        </button>

        {selected && (
          <SignalDetail
            activeHighlightId={activeHighlightId}
            highlightsVisible={highlightsVisible}
            onHighlightVisibilityChange={onHighlightVisibilityChange}
            onSelectHighlight={onSelectHighlight}
            onSaveFeedback={onSaveFeedback}
            signal={signal}
            tourActiveTargetId={tourActiveTargetId}
            tourTargetId={tourTargetId ? "progress-card-expanded" : undefined}
          />
        )}
      </div>
    </div>
  );
}

function toSecondPerson(text: string) {
  return text
    .replace(/\bThe user recognizes\b/g, "You recognize")
    .replace(/\bThe user starts\b/g, "You start")
    .replace(/\bThe user weighs\b/g, "You weigh")
    .replace(/\bThe user formulates\b/g, "You form")
    .replace(/\bThe user expresses\b/g, "You show")
    .replace(/\bthe user recognizes\b/g, "you recognize")
    .replace(/\bthe user starts\b/g, "you start")
    .replace(/\bthe user weighs\b/g, "you weigh")
    .replace(/\bthe user formulates\b/g, "you form")
    .replace(/\bthe user expresses\b/g, "you show")
    .replace(/\bThe user\b/g, "You")
    .replace(/\bthe user\b/g, "you")
    .replace(/\bUser\b/g, "You")
    .replace(/\buser\b/g, "you");
}
