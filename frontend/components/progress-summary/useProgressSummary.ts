"use client";

import { useEffect, useState } from "react";

import { getConversationSummary, toErrorMessage } from "@/lib/api";
import type {
  ProgressSignal,
  SessionSummaryResponse,
  SummaryItem as SummaryItemType,
} from "@/lib/types";

export function useProgressSummary(
  sessionId: string | null,
  progressSignals: ProgressSignal[],
) {
  const [summary, setSummary] = useState<SessionSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const planetsByIndicator = new Map(
    progressSignals.map((signal) => [signal.indicator ?? signal.cardId, signal.planet]),
  );

  useEffect(() => {
    if (!sessionId) {
      setSummary(null);
      setErrorMessage("Start a conversation before generating a summary.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    getConversationSummary(sessionId)
      .then(setSummary)
      .catch((error) => setErrorMessage(toErrorMessage(error)))
      .finally(() => setIsLoading(false));
  }, [sessionId]);

  return {
    errorMessage,
    isLoading,
    summary,
    summaryItems: (summary?.accomplishments ?? []).map((item, index) =>
      toSummaryItem(item, index, planetsByIndicator),
    ),
  };
}

function toSummaryItem(
  item: SessionSummaryResponse["accomplishments"][number],
  index: number,
  planetsByIndicator: Map<string, string>,
): SummaryItemType {
  return {
    id: index + 1,
    indicator: item.indicator,
    title: item.title,
    therapyTerm: item.therapy_term,
    stage: item.stage,
    description: item.description,
    planet: planetsByIndicator.get(item.indicator) ?? "/planet-pictures/blue/1.png",
  };
}
