"use client";

import { CircleHelp } from "lucide-react";

import { SignalTimeline } from "@/components/progress-insights/signal-timeline";
import type { ProgressSignal, SignalStatus } from "@/lib/types";

// Main progress insights section for detected evidence of goal progress.
export function ProgressInsights({
  activeHighlightId,
  highlightsVisible,
  onHighlightVisibilityChange,
  onSelectHighlight,
  onSelectSignal,
  onSaveFeedback,
  selectedSignalId,
  signals,
  tourActiveTargetId,
}: {
  activeHighlightId: string | null;
  highlightsVisible: boolean;
  onHighlightVisibilityChange: (visible: boolean) => void;
  onSelectHighlight: (highlightId: string) => void;
  onSelectSignal: (id: number) => void;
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
    <div data-tour-id="progress-insights">
      <section className="insight-heading">
        <h2>Progress insights</h2>
        <p>
          Detected moments that may indicate progress.
          <button
            aria-label="About progress insight categories"
            className="insight-help"
            type="button"
          >
            <CircleHelp aria-hidden="true" size={15} />
            <span className="insight-help-text" role="tooltip">
              These categories help notice progress as it shows up in your
              conversation. When a moment matches one, it will appear below with
              supporting evidence.
            </span>
          </button>
        </p>
      </section>

      <SignalTimeline
        activeHighlightId={activeHighlightId}
        highlightsVisible={highlightsVisible}
        onHighlightVisibilityChange={onHighlightVisibilityChange}
        onSelectHighlight={onSelectHighlight}
        onSelect={onSelectSignal}
        onSaveFeedback={onSaveFeedback}
        selectedSignalId={selectedSignalId}
        signals={signals}
        tourActiveTargetId={tourActiveTargetId}
      />
    </div>
  );
}
