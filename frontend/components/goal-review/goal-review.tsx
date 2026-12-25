"use client";

import { Edit3, Target } from "lucide-react";

// import { useGoalReview } from "@/components/goal-review/useGoalReview";
// import { VersionHistory } from "@/components/goal-review/version-history";
// import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Goal, GoalVersion } from "@/lib/types";

// Shows the current persisted goal plus lightweight version history.
export function GoalReview({
  goal,
  onEditGoal,
}: {
  goal: Goal;
  onEditGoal: () => void;
}) {
  // Version history is temporarily hidden. Keep the implementation comments in place
  // so it can be restored without rebuilding the feature.
  // const review = useGoalReview(goal);
  // const selectedVersion = review.selectedVersion;
  const goalText = goal.text;
  const firstVersion = undefined;

  return (
    <Card className="goal-review" data-tour-id="current-goal">
      <div className="goal-topline">
        <div className="goal-title">
          <Target size={18} />
          <h2>Your goal</h2>
        </div>
        <Button
          className="goal-action-button"
          onClick={onEditGoal}
          size="sm"
          variant="ghost"
          type="button"
        >
          <Edit3 size={12} />
          Edit
        </Button>
      </div>

      <div className="goal-copy">
        <GoalDiff currentText={goalText} firstVersion={firstVersion} />
        <div className="goal-meta" aria-label="Goal progress summary">
          {/* <Badge variant="outline">
            Version {selectedVersion?.version_number ?? goal.version_number}
          </Badge>
          <Badge variant="secondary">
            {selectedVersion?.is_current ? "Current" : "History"}
          </Badge> */}
          {/* <Badge variant="outline">Last updated {formatGoalTime(goal.last_updated_at)}</Badge> */}
          {/* <Button
            aria-expanded={review.historyOpen}
            className="goal-action-button history-inline-button"
            size="sm"
            variant="ghost"
            onClick={review.toggleHistory}
            type="button"
          >
            <RefreshCcw size={14} />
            View History
            <ChevronDown
              className={review.historyOpen ? "chevron open" : "chevron"}
              size={14}
            />
          </Button> */}
        </div>
      </div>

      {/* {review.historyOpen && (
        <VersionHistory
          onClose={() => review.setHistoryOpen(false)}
          onSelectVersion={review.setSelectedVersionId}
          selectedVersionId={review.selectedVersionId}
          versions={review.versions}
        />
      )}

      {review.historyOpen && review.historyLoading && (
        <p className="history-status">Loading history...</p>
      )}
      {review.historyOpen && review.historyError && (
        <p className="history-status error">{review.historyError}</p>
      )} */}
    </Card>
  );
}

function GoalDiff({
  currentText,
  firstVersion,
}: {
  currentText: string;
  firstVersion?: GoalVersion;
}) {
  const hasBaseline = firstVersion && firstVersion.text !== currentText;
  const segments = hasBaseline
    ? buildWordDiff(firstVersion.text, currentText)
    : [{ type: "same" as const, text: currentText }];

  return (
    <div className="goal-diff-block">
      {hasBaseline && <span className="goal-diff-label">Compared with V1</span>}
      <p className="goal-diff">
        {segments.map((segment, index) => {
          if (segment.type === "same") {
            return <span key={`${segment.type}-${index}`}>{segment.text}</span>;
          }

          return (
            <span
              className={segment.type === "added" ? "diff-added" : "diff-removed"}
              key={`${segment.type}-${index}`}
            >
              {segment.text}
            </span>
          );
        })}
      </p>
    </div>
  );
}

type DiffSegment = {
  text: string;
  type: "added" | "removed" | "same";
};

// Small word-level LCS diff so goal history can show additions and removals.
function buildWordDiff(previousText: string, currentText: string): DiffSegment[] {
  const previousWords = tokenizeGoalText(previousText);
  const currentWords = tokenizeGoalText(currentText);
  const table = Array.from({ length: previousWords.length + 1 }, () =>
    Array(currentWords.length + 1).fill(0),
  );

  for (let previousIndex = previousWords.length - 1; previousIndex >= 0; previousIndex -= 1) {
    for (let currentIndex = currentWords.length - 1; currentIndex >= 0; currentIndex -= 1) {
      table[previousIndex][currentIndex] =
        previousWords[previousIndex] === currentWords[currentIndex]
          ? table[previousIndex + 1][currentIndex + 1] + 1
          : Math.max(table[previousIndex + 1][currentIndex], table[previousIndex][currentIndex + 1]);
    }
  }

  const segments: DiffSegment[] = [];
  let previousIndex = 0;
  let currentIndex = 0;

  while (previousIndex < previousWords.length && currentIndex < currentWords.length) {
    if (previousWords[previousIndex] === currentWords[currentIndex]) {
      segments.push({ type: "same", text: previousWords[previousIndex] });
      previousIndex += 1;
      currentIndex += 1;
    } else if (table[previousIndex + 1][currentIndex] >= table[previousIndex][currentIndex + 1]) {
      segments.push({ type: "removed", text: previousWords[previousIndex] });
      previousIndex += 1;
    } else {
      segments.push({ type: "added", text: currentWords[currentIndex] });
      currentIndex += 1;
    }
  }

  while (previousIndex < previousWords.length) {
    segments.push({ type: "removed", text: previousWords[previousIndex] });
    previousIndex += 1;
  }

  while (currentIndex < currentWords.length) {
    segments.push({ type: "added", text: currentWords[currentIndex] });
    currentIndex += 1;
  }

  return mergeAdjacentDiffSegments(segments);
}

function tokenizeGoalText(text: string) {
  return text.match(/\S+\s*/g) ?? [];
}

function mergeAdjacentDiffSegments(segments: DiffSegment[]) {
  return segments.reduce<DiffSegment[]>((merged, segment) => {
    const previous = merged.at(-1);
    if (previous?.type === segment.type) {
      previous.text += segment.text;
      return merged;
    }

    merged.push({ ...segment });
    return merged;
  }, []);
}

function formatGoalTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "recently";
  return parsed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
