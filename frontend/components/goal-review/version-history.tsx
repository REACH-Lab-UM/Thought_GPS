import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { GoalVersion } from "@/lib/types";

// Version history popover for reviewing how the goal wording changed.
export function VersionHistory({
  onClose,
  onSelectVersion,
  selectedVersionId,
  versions,
}: {
  onClose: () => void;
  onSelectVersion: (id: string) => void;
  selectedVersionId: string;
  versions: GoalVersion[];
}) {
  return (
    <div className="history-popover">
      <div className="history-header">
        <h3>Version History</h3>
        <Button
          aria-label="Close version history"
          onClick={onClose}
          size="icon"
          variant="ghost"
          type="button"
        >
          <X size={16} />
        </Button>
      </div>
      <div className="history-list">
        {versions.map((version) => (
          <HistoryItem
            key={version.id}
            onSelect={() => onSelectVersion(version.id)}
            selected={version.id === selectedVersionId}
            version={version}
          />
        ))}
      </div>
    </div>
  );
}

function HistoryItem({
  onSelect,
  selected,
  version,
}: {
  onSelect: () => void;
  selected: boolean;
  version: GoalVersion;
}) {
  return (
    <button
      aria-pressed={selected}
      className={selected ? "history-item active" : "history-item"}
      onClick={onSelect}
      type="button"
    >
      <span className="history-dot" />
      <span>
        <strong>Version {version.version_number}</strong>
        <small>{formatGoalTime(version.created_at)}</small>
        <em>{version.text}</em>
      </span>
    </button>
  );
}

function formatGoalTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Earlier";
  return parsed.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
