"use client";

import { useEffect, useRef, useState } from "react";

import {
  archiveCurrentGoal,
  createGoal,
  getConversationProgressSignals,
  getCurrentGoal,
  getMe,
  logInteractionEvent,
  logout,
  saveProgressSignalFeedback,
  toErrorMessage,
  updateGoal,
} from "@/lib/api";
import type {
  AuthUser,
  Goal,
  ProgressSignal,
  ProgressSignalFeedback,
  SignalStatus,
} from "@/lib/types";

import {
  applyProgressThemes,
  emptyProgressSignals,
  getUnreadHighlightCount,
  toProgressSignals,
} from "./progressSignals";

export type GoalModalMode = "create" | "edit";

export function useProgressDashboard() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalLoading, setGoalLoading] = useState(true);
  const [goalSaving, setGoalSaving] = useState(false);
  const [sessionResetting, setSessionResetting] = useState(false);
  const [goalError, setGoalError] = useState("");
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalModalMode, setGoalModalMode] = useState<GoalModalMode>("create");
  const [signals, setSignals] = useState<ProgressSignal[]>(emptyProgressSignals);
  const [selectedSignalId, setSelectedSignalId] = useState<number | null>(null);
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [reviewedHighlightIds, setReviewedHighlightIds] = useState<string[]>([]);
  const [hiddenHighlightCardIds, setHiddenHighlightCardIds] = useState<string[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [newSessionKey, setNewSessionKey] = useState(0);
  const [activeInsightCardId, setActiveInsightCardId] = useState<string | null>(null);
  const seenHighlightIdsRef = useRef<Set<string>>(new Set());
  const activeInsightTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    void loadAuth();
  }, []);

  useEffect(() => {
    if (authUser) {
      void loadGoal();
    }
  }, [authUser]);

  useEffect(() => {
    resetActiveInsightState();
    void loadProgressSignals({ suppressFlash: true });
  }, [activeSessionId]);

  useEffect(() => {
    return () => {
      if (activeInsightTimeoutRef.current) {
        window.clearTimeout(activeInsightTimeoutRef.current);
      }
    };
  }, []);

  async function loadAuth() {
    setAuthLoading(true);
    try {
      const response = await getMe();
      if (response.user.role !== "admin" && response.user.study_condition === "baseline") {
        window.location.href = "/y";
        return;
      }
      setAuthUser(response.user);
    } catch {
      window.location.href = "/login";
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      window.location.href = "/login";
    }
  }

  async function loadGoal() {
    setGoalLoading(true);
    setGoalError("");
    try {
      const response = await getCurrentGoal();
      setGoal(response.goal);
    } catch (requestError) {
      setGoal(null);
      setGoalError(toErrorMessage(requestError));
    } finally {
      setGoalLoading(false);
    }
  }

  async function saveHighlightFeedback(
    highlightId: string,
    status: Exclude<SignalStatus, "new">,
    note: string,
  ) {
    if (!activeSessionId) {
      return;
    }

    setSignals((current) =>
      updateHighlightFeedback(current, highlightId, { note, status }),
    );

    try {
      const response = await saveProgressSignalFeedback(activeSessionId, highlightId, {
        note,
        status,
      });
      setSignals((current) =>
        updateHighlightFeedback(current, highlightId, response.feedback),
      );
    } catch (requestError) {
      setGoalError(toErrorMessage(requestError));
      void loadProgressSignals({ suppressFlash: true });
    }
  }

  function openAddGoalModal() {
    setGoalError("");
    setGoalModalMode("create");
    setGoalModalOpen(true);
  }

  function openEditGoalModal() {
    setGoalError("");
    setGoalModalMode("edit");
    setGoalModalOpen(true);
  }

  async function startNewSessionSetup() {
    setSessionResetting(true);
    setGoalError("");
    try {
      await archiveCurrentGoal();
      setGoal(null);
      setSelectedSignalId(null);
      setActiveHighlightId(null);
      setReviewedHighlightIds([]);
      setHiddenHighlightCardIds([]);
      setSummaryOpen(false);
      setActiveSessionId(null);
      setSignals(emptyProgressSignals);
      resetActiveInsightState();
      setNewSessionKey((current) => current + 1);
    } catch (requestError) {
      setGoalError(toErrorMessage(requestError));
    } finally {
      setSessionResetting(false);
    }
  }

  async function saveGoal(goalText: string) {
    setGoalSaving(true);
    setGoalError("");
    try {
      const savedGoal =
        goal && goalModalMode === "edit"
          ? await updateGoal({ text: goalText })
          : await createGoal({ text: goalText });
      setGoal(savedGoal);
      setGoalModalOpen(false);
      setSelectedSignalId(null);
      setActiveHighlightId(null);
      setReviewedHighlightIds([]);
      setHiddenHighlightCardIds([]);
    } catch (requestError) {
      setGoalError(toErrorMessage(requestError));
    } finally {
      setGoalSaving(false);
    }
  }

  async function loadProgressSignals(options: { suppressFlash?: boolean } = {}) {
    if (!activeSessionId) {
      setSignals(emptyProgressSignals);
      seenHighlightIdsRef.current = new Set();
      setActiveInsightCardId(null);
      return;
    }

    try {
      const response = await getConversationProgressSignals(activeSessionId);
      const nextSignals = toProgressSignals(response);
      updateActiveInsightState(nextSignals, options.suppressFlash ?? false);
      setSignals(nextSignals);
    } catch {
      setSignals(emptyProgressSignals);
    }
  }

  function updateActiveInsightState(nextSignals: ProgressSignal[], suppressFlash: boolean) {
    const nextHighlightIds = new Set<string>();
    const newCardIds: string[] = [];

    for (const signal of nextSignals) {
      for (const highlight of signal.highlights) {
        nextHighlightIds.add(highlight.id);
        if (!suppressFlash && !seenHighlightIdsRef.current.has(highlight.id)) {
          newCardIds.push(signal.cardId);
        }
      }
    }

    seenHighlightIdsRef.current = nextHighlightIds;

    if (newCardIds.length) {
      const latestCardId = newCardIds[newCardIds.length - 1];
      setActiveInsightCardId(latestCardId);
      if (activeInsightTimeoutRef.current) {
        window.clearTimeout(activeInsightTimeoutRef.current);
      }
      activeInsightTimeoutRef.current = window.setTimeout(() => {
        setActiveInsightCardId(null);
        activeInsightTimeoutRef.current = null;
      }, 10000);
    }
  }

  function resetActiveInsightState() {
    seenHighlightIdsRef.current = new Set();
    setActiveInsightCardId(null);
    if (activeInsightTimeoutRef.current) {
      window.clearTimeout(activeInsightTimeoutRef.current);
      activeInsightTimeoutRef.current = null;
    }
  }

  function selectHighlight(highlightId: string) {
    const signal = signals.find((item) =>
      item.highlights.some((highlight) => highlight.id === highlightId),
    );
    if (signal) {
      setSelectedSignalId(signal.id);
      void logInteractionEvent({
        event_payload: {
          card_id: signal.cardId,
          highlight_id: highlightId,
          indicator: signal.indicator,
        },
        event_type: "progress_highlight_clicked",
        session_id: activeSessionId,
      });
    }
    markHighlightReviewed(highlightId);
    setActiveHighlightId(highlightId);
    scrollToHighlight(highlightId);
  }

  function selectSignal(id: number) {
    const nextId = selectedSignalId === id ? null : id;
    const signal = nextId ? signals.find((item) => item.id === nextId) : undefined;
    const firstUnreadHighlight = signal?.highlights.find(
      (highlight) => !reviewedHighlightIds.includes(highlight.id),
    );
    const firstHighlight = firstUnreadHighlight ?? signal?.highlights[0];

    setSelectedSignalId(nextId);
    if (firstHighlight) {
      void logInteractionEvent({
        event_payload: {
          card_id: signal?.cardId,
          indicator: signal?.indicator,
          signal_id: nextId,
        },
        event_type: "progress_card_opened",
        session_id: activeSessionId,
      });
      markHighlightReviewed(firstHighlight.id);
      setActiveHighlightId(firstHighlight.id);
      scrollToHighlight(firstHighlight.id);
    } else if (!nextId) {
      setActiveHighlightId(null);
    }
  }

  function previewSignal(id: number | null) {
    setSelectedSignalId(id);
  }

  function markHighlightReviewed(highlightId: string) {
    setReviewedHighlightIds((current) =>
      current.includes(highlightId) ? current : [...current, highlightId],
    );
  }

  function selectHighlightFromChat(highlightId: string) {
    selectHighlight(highlightId);
    window.setTimeout(() => {
      const signal = signals.find((item) =>
        item.highlights.some((highlight) => highlight.id === highlightId),
      );
      if (!signal) return;
      document
        .querySelector(`[data-progress-card-id="${signal.cardId}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }

  function setSelectedSignalHighlightsVisible(visible: boolean) {
    const selectedSignal = signals.find((signal) => signal.id === selectedSignalId);
    if (!selectedSignal) return;

    setHiddenHighlightCardIds((current) => {
      const next = new Set(current);
      if (visible) {
        next.delete(selectedSignal.cardId);
      } else {
        next.add(selectedSignal.cardId);
      }
      return Array.from(next);
    });

    if (!visible) {
      const activeHighlightBelongsToSignal = selectedSignal.highlights.some(
        (highlight) => highlight.id === activeHighlightId,
      );
      if (activeHighlightBelongsToSignal) {
        setActiveHighlightId(null);
      }
    }
  }

  const themedSignals = applyProgressThemes(signals);
  const visibleChatHighlights = themedSignals
    .filter((signal) => !hiddenHighlightCardIds.includes(signal.cardId))
    .flatMap((signal) => signal.highlights);
  const displaySignals = themedSignals.map((signal) => ({
    ...signal,
    badge: formatUnreadBadge(getUnreadHighlightCount(signal, reviewedHighlightIds)),
    isLatest: activeInsightCardId === signal.cardId,
  }));
  const selectedSignalHighlightsVisible = !hiddenHighlightCardIds.includes(
    signals.find((signal) => signal.id === selectedSignalId)?.cardId ?? "",
  );

  return {
    activeHighlightId,
    activeSessionId,
    authLoading,
    authUser,
    displaySignals,
    goal,
    goalError,
    goalLoading,
    goalModalMode,
    goalModalOpen,
    goalSaving,
    handleLogout,
    loadProgressSignals,
    loggingOut,
    newSessionKey,
    openAddGoalModal,
    openEditGoalModal,
    previewSignal,
    saveGoal,
    saveHighlightFeedback,
    selectedSignalHighlightsVisible,
    selectedSignalId,
    selectHighlight,
    selectHighlightFromChat,
    selectSignal,
    sessionResetting,
    setActiveSessionId,
    setGoalModalOpen,
    setSelectedSignalHighlightsVisible,
    setSummaryOpen,
    startNewSessionSetup,
    summaryOpen,
    visibleChatHighlights,
  };
}

function formatUnreadBadge(count: number) {
  if (count <= 0) return undefined;
  return count > 9 ? "+9" : `+${count}`;
}

function updateHighlightFeedback(
  signals: ProgressSignal[],
  highlightId: string,
  feedback: ProgressSignalFeedback,
) {
  return signals.map((signal) => ({
    ...signal,
    highlights: signal.highlights.map((highlight) =>
      highlight.id === highlightId ? { ...highlight, feedback } : highlight,
    ),
  }));
}

function scrollToHighlight(highlightId: string) {
  window.setTimeout(() => {
    document
      .querySelector(`[data-highlight-id="${highlightId}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }, 50);
}
