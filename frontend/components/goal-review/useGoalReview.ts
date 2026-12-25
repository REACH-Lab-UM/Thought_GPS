"use client";

import { useEffect, useState } from "react";

import { getGoalHistory, toErrorMessage } from "@/lib/api";
import type { Goal, GoalVersion } from "@/lib/types";

export function useGoalReview(goal: Goal) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<GoalVersion[]>(() => [currentGoalAsVersion(goal)]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState(goal.id);
  const selectedVersion =
    versions.find((version) => version.id === selectedVersionId) ?? versions[0];
  const firstVersion = versions.find((version) => version.version_number === 1);

  useEffect(() => {
    const currentVersion = currentGoalAsVersion(goal);
    setVersions([currentVersion]);
    setSelectedVersionId(currentVersion.id);
    setHistoryError("");
  }, [goal]);

  useEffect(() => {
    if (goal.version_number <= 1) return;
    void loadHistory();
  }, [goal.id, goal.version_number]);

  async function loadHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await getGoalHistory(goal.id);
      setVersions(response.versions);
      setSelectedVersionId(
        response.versions.find((version) => version.is_current)?.id ??
          response.versions[0]?.id ??
          goal.id,
      );
    } catch (error) {
      setHistoryError(toErrorMessage(error));
    } finally {
      setHistoryLoading(false);
    }
  }

  function toggleHistory() {
    setHistoryOpen((current) => !current);
    if (!historyOpen && versions.length === 1) {
      void loadHistory();
    }
  }

  return {
    firstVersion,
    historyError,
    historyLoading,
    historyOpen,
    selectedVersion,
    selectedVersionId,
    setHistoryOpen,
    setSelectedVersionId,
    toggleHistory,
    versions,
  };
}

function currentGoalAsVersion(goal: Goal): GoalVersion {
  return {
    id: goal.id,
    goal_id: goal.id,
    text: goal.text,
    version_number: goal.version_number,
    is_current: goal.is_current,
    created_at: goal.last_updated_at,
  };
}
