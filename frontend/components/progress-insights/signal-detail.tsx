import { ChevronLeft, ChevronRight, CircleHelp, Highlighter, ThumbsDown, ThumbsUp } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import { RatingButton } from "@/components/progress-insights/rating-button";
import { Textarea } from "@/components/ui/textarea";
import type { ProgressSignal, SignalStatus } from "@/lib/types";

// Expanded evidence review area for one progress signal.
export function SignalDetail({
  activeHighlightId,
  highlightsVisible,
  onHighlightVisibilityChange,
  onSelectHighlight,
  onSaveFeedback,
  signal,
  tourActiveTargetId,
  tourTargetId,
}: {
  activeHighlightId: string | null;
  highlightsVisible: boolean;
  onHighlightVisibilityChange: (visible: boolean) => void;
  onSelectHighlight: (highlightId: string) => void;
  onSaveFeedback: (
    highlightId: string,
    status: Exclude<SignalStatus, "new">,
    note: string,
  ) => Promise<void>;
  signal: ProgressSignal;
  tourActiveTargetId?: string;
  tourTargetId?: string;
}) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const highlights = signal.highlights;
  const activeIndex = useMemo(() => {
    const index = highlights.findIndex((highlight) => highlight.id === activeHighlightId);
    return index >= 0 ? index : 0;
  }, [activeHighlightId, highlights]);
  const activeHighlight = highlights[activeIndex];
  const hasHighlights = highlights.length > 0;
  const progressReason = hasHighlights
    ? toSecondPerson(activeHighlight?.rationale ?? signal.reason)
    : signal.reason;
  const activeFeedback = activeHighlight?.feedback;
  const activeFeedbackStatus = activeFeedback?.status ?? "new";

  useEffect(() => {
    if (tourActiveTargetId === "progress-card-feedback") {
      setNoteOpen(true);
    }
  }, [tourActiveTargetId]);

  useEffect(() => {
    setNote(activeHighlight?.feedback?.note ?? "");
  }, [activeHighlight?.id, activeHighlight?.feedback?.note]);

  function selectIndex(index: number) {
    const highlight = highlights[index];
    if (highlight) {
      onSelectHighlight(highlight.id);
    }
  }

  function toggleHighlights() {
    const nextVisible = !highlightsVisible;
    onHighlightVisibilityChange(nextVisible);
    if (nextVisible && activeHighlight) {
      onSelectHighlight(activeHighlight.id);
    }
  }

  function saveActiveFeedback(
    status: Exclude<SignalStatus, "new">,
    nextNote = note,
  ) {
    if (!activeHighlight) return;
    void onSaveFeedback(activeHighlight.id, status, nextNote);
  }

  function saveNoteIfNeeded() {
    if (!activeHighlight || (!activeFeedback && !note.trim())) return;
    const status = activeFeedback?.status ?? "unsure";
    saveActiveFeedback(status, note);
  }

  return (
    <div className="signal-detail" data-tour-id={tourTargetId}>
      <section>
        <h3>Why this may indicate progress</h3>
        <p>{progressReason}</p>
      </section>

      <section className="evidence-review">
        <div className="evidence-heading-row">
          <h3>Evidence from conversation</h3>
          <div className="evidence-nav-group">
            <span>{hasHighlights ? `${activeIndex + 1} of ${highlights.length}` : "0 of 0"}</span>
            <div className="evidence-nav" data-tour-id="progress-card-arrows">
              <button
                aria-label="Previous highlight"
                disabled={!hasHighlights || activeIndex === 0}
                onClick={() => selectIndex(activeIndex - 1)}
                type="button"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label="Next highlight"
                disabled={!hasHighlights || activeIndex === highlights.length - 1}
                onClick={() => selectIndex(activeIndex + 1)}
                type="button"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>

        <div className="evidence-controls">
          <button
            aria-pressed={highlightsVisible}
            className={
              highlightsVisible
                ? "highlight-toggle active is-hidden"
                : "highlight-toggle is-hidden"
            }
            disabled={!hasHighlights}
            onClick={toggleHighlights}
            type="button"
          >
            <Highlighter size={15} />
            Highlight in chat
            <span className="toggle-pill" aria-hidden="true">
              <span />
            </span>
          </button>
        </div>

        <button
          className="evidence-preview"
          disabled={!activeHighlight}
          onClick={() => activeHighlight && onSelectHighlight(activeHighlight.id)}
          type="button"
        >
          {activeHighlight?.planet && (
            <span className="evidence-preview-planet" aria-hidden="true">
              <Image alt="" height={48} src={activeHighlight.planet} width={48} />
            </span>
          )}
          <span className="evidence-preview-copy">
            <span>{activeHighlight?.excerpt ?? "You’re still working on this!"}</span>
            {activeHighlight && <small>You</small>}
          </span>
        </button>
      </section>

      <section
        className="feedback-review"
        data-tour-id={tourTargetId ? "progress-card-feedback" : undefined}
      >
        <button
          className="feedback-toggle"
          onClick={() => setNoteOpen((current) => !current)}
          type="button"
        >
          <span>{noteOpen ? "Review feedback" : "+ Review accuracy and add note"}</span>
          <ChevronRight className={noteOpen ? "signal-chevron open" : "signal-chevron"} size={17} />
        </button>
        {noteOpen && (
          <div className="feedback-body">
            <div className="accuracy-review">
              <h3>Was this accurate?</h3>
              <div className="rating-row compact">
                <RatingButton
                  active={activeFeedbackStatus === "agree"}
                  icon={<ThumbsUp size={14} />}
                  label="Agree"
                  onClick={() => saveActiveFeedback("agree")}
                />
                <RatingButton
                  active={activeFeedbackStatus === "unsure"}
                  icon={<CircleHelp size={14} />}
                  label="Not sure"
                  onClick={() => saveActiveFeedback("unsure")}
                />
                <RatingButton
                  active={activeFeedbackStatus === "disagree"}
                  icon={<ThumbsDown size={14} />}
                  label="Disagree"
                  onClick={() => saveActiveFeedback("disagree")}
                />
              </div>
            </div>

            <label className="note-box">
              <span>Add a note</span>
              <Textarea
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                onBlur={saveNoteIfNeeded}
                placeholder="Write your thoughts..."
                value={note}
              />
              <small>{note.length} / 200</small>
            </label>
          </div>
        )}
      </section>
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
