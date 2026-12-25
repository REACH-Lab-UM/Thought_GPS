"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Map } from "lucide-react";

import { ConversationPanel } from "@/components/conversation/conversation-panel";
import { InlineGoalForm } from "@/components/goal-setup/inline-goal-form";
import { GoalModal } from "@/components/goal-review/goal-modal";
import { GoalReview } from "@/components/goal-review/goal-review";
import { ProgressInsights } from "@/components/progress-insights/progress-insights";
import { ProgressSummary } from "@/components/progress-summary/progress-summary";
import { GuidedTour, type GuidedTourStep } from "@/components/tour/guided-tour";
import { logInteractionEvent } from "@/lib/api";
import type { ProgressSignal, SignalStatus } from "@/lib/types";

import { demoTourMessages, demoTourSignals } from "./demoTourData";
import { useProgressDashboard } from "./useProgressDashboard";

const TOUR_STEP_IDS = {
  conversation: "conversation-panel",
  goal: "current-goal",
  insights: "progress-insights",
  foldedCard: "progress-card-folded",
  expandedCard: "progress-card-expanded",
  conversationHighlight: "conversation-highlight",
  arrows: "progress-card-arrows",
  feedback: "progress-card-feedback",
  summary: "summary-button",
  showTour: "show-tour-button",
} as const;

const TOUR_STEPS: GuidedTourStep[] = [
  {
    targetId: TOUR_STEP_IDS.conversation,
    title: "Conversation",
    description: "This is a space for you to talk about your goal and learn about how you can address it.",
  },
  {
    targetId: TOUR_STEP_IDS.goal,
    title: "Your Goal",
    description: "Your goal stays here as a gentle reminder of what you are working on.",
  },
  {
    targetId: TOUR_STEP_IDS.insights,
    title: "Progress Insights",
    description: "As you talk, small moments of progress may show up here.",
  },
  {
    targetId: TOUR_STEP_IDS.foldedCard,
    title: "Progress Categories",
    description: "These cards track progress during the conversation.",
  },
  {
    targetId: TOUR_STEP_IDS.expandedCard,
    title: "Review Evidence",
    description: "You can expand each progress category to see specific insights from the conversation that contribute to progress.",
  },
  {
    targetId: TOUR_STEP_IDS.conversationHighlight,
    title: "Open a Progress Insight",
    description: "When a highlighted phrase appears in the conversation, click it to open the matching progress category on the right.",
  },
  {
    targetId: TOUR_STEP_IDS.arrows,
    title: "Move Through Insights",
    description: "When there are multiple progress insights, use the left and right arrows to see them.",
  },
  {
    targetId: TOUR_STEP_IDS.feedback,
    title: "Add Feedback",
    description: "If an insight feels off, you can mark whether it was accurate and leave a quick note.",
  },
  {
    targetId: TOUR_STEP_IDS.summary,
    title: "Conversation Summary",
    description: "When you are ready, you can click 'View Summary' to get a recap of the conversation.",
  },
  {
    targetId: TOUR_STEP_IDS.showTour,
    title: "Show Tour",
    description: "You can click 'Show tour' here anytime to see this guide again.",
  },
];

export function GoalProgressDashboard() {
  const dashboard = useProgressDashboard();
  const [newConversationConfirmOpen, setNewConversationConfirmOpen] = useState(false);
  const [summaryPromptOpen, setSummaryPromptOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [conversationReadyForTour, setConversationReadyForTour] = useState(false);
  const [demoSelectedSignalId, setDemoSelectedSignalId] = useState<number | null>(null);
  const [demoActiveHighlightId, setDemoActiveHighlightId] = useState<string | null>(null);
  const summaryPromptTimeoutRef = useRef<number | null>(null);
  const summaryOpenRef = useRef(false);
  const tourStorageKey = useMemo(
    () => dashboard.authUser ? `progress-tour-complete-${dashboard.authUser.id}` : null,
    [dashboard.authUser],
  );
  const useDemoTourData = tourOpen && !dashboard.displaySignals.some((signal) => signal.present);
  const displayedSignals = useDemoTourData ? demoTourSignals : dashboard.displaySignals;
  const displayedActiveHighlightId = useDemoTourData
    ? demoActiveHighlightId
    : dashboard.activeHighlightId;
  const displayedSelectedSignalId = useDemoTourData
    ? demoSelectedSignalId
    : dashboard.selectedSignalId;
  const displayedChatHighlights = useDemoTourData
    ? demoTourSignals.flatMap((signal) => signal.highlights)
    : dashboard.visibleChatHighlights;
  const displayedHighlightsVisible = useDemoTourData
    ? true
    : dashboard.visibleChatHighlights.length > 0;
  const displayedSignalHighlightsVisible = useDemoTourData
    ? true
    : dashboard.selectedSignalHighlightsVisible;
  const displayedMessages = useDemoTourData ? demoTourMessages : undefined;

  useEffect(() => {
    if (
      !dashboard.authUser ||
      !dashboard.goal ||
      dashboard.goalLoading ||
      !conversationReadyForTour ||
      !tourStorageKey
    ) {
      return;
    }

    if (window.localStorage.getItem(tourStorageKey) === "true") {
      return;
    }

    setTourStepIndex(0);
    setTourOpen(true);
  }, [
    conversationReadyForTour,
    dashboard.authUser,
    dashboard.goal,
    dashboard.goalLoading,
    tourStorageKey,
  ]);

  useEffect(() => {
    return () => {
      if (summaryPromptTimeoutRef.current) {
        window.clearTimeout(summaryPromptTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    summaryOpenRef.current = dashboard.summaryOpen;
    if (dashboard.summaryOpen) {
      setSummaryPromptOpen(false);
    }
  }, [dashboard.summaryOpen]);

  useEffect(() => {
    setSummaryPromptOpen(false);
    if (summaryPromptTimeoutRef.current) {
      window.clearTimeout(summaryPromptTimeoutRef.current);
      summaryPromptTimeoutRef.current = null;
    }
  }, [dashboard.activeSessionId]);

  useEffect(() => {
    if (!tourOpen) return;

    const firstSignalId = displayedSignals[0]?.id;
    if (
      TOUR_STEPS[tourStepIndex]?.targetId === TOUR_STEP_IDS.foldedCard &&
      displayedSelectedSignalId === firstSignalId
    ) {
      previewDisplayedSignal(null);
    }

    if (
      TOUR_STEPS[tourStepIndex]?.targetId === TOUR_STEP_IDS.expandedCard &&
      firstSignalId &&
      displayedSelectedSignalId !== firstSignalId
    ) {
      previewDisplayedSignal(firstSignalId);
    }

    if (
      TOUR_STEPS[tourStepIndex]?.targetId === TOUR_STEP_IDS.arrows &&
      firstSignalId &&
      displayedSelectedSignalId !== firstSignalId
    ) {
      previewDisplayedSignal(firstSignalId);
    }

    if (
      TOUR_STEPS[tourStepIndex]?.targetId === TOUR_STEP_IDS.feedback &&
      firstSignalId &&
      displayedSelectedSignalId !== firstSignalId
    ) {
      previewDisplayedSignal(firstSignalId);
    }
  }, [displayedSelectedSignalId, displayedSignals, tourOpen, tourStepIndex, useDemoTourData]);

  function openTour() {
    setTourStepIndex(0);
    setTourOpen(true);
  }

  function changeTourStep(nextStepIndex: number) {
    const nextStep = TOUR_STEPS[nextStepIndex];
    const firstSignalId = displayedSignals[0]?.id;

    if (
      (nextStep?.targetId === TOUR_STEP_IDS.expandedCard ||
        nextStep?.targetId === TOUR_STEP_IDS.arrows ||
        nextStep?.targetId === TOUR_STEP_IDS.feedback) &&
      firstSignalId
    ) {
      previewDisplayedSignal(firstSignalId);
      window.setTimeout(() => setTourStepIndex(nextStepIndex), 0);
      return;
    }

    if (nextStep?.targetId === TOUR_STEP_IDS.foldedCard) {
      previewDisplayedSignal(null);
      window.setTimeout(() => setTourStepIndex(nextStepIndex), 0);
      return;
    }

    setTourStepIndex(nextStepIndex);
  }

  function closeTour(markComplete: boolean) {
    setTourOpen(false);
    setDemoSelectedSignalId(null);
    setDemoActiveHighlightId(null);
    if (markComplete && tourStorageKey) {
      window.localStorage.setItem(tourStorageKey, "true");
    }
  }

  function previewDisplayedSignal(signalId: number | null) {
    if (!useDemoTourData) {
      dashboard.previewSignal(signalId);
      return;
    }

    setDemoSelectedSignalId(signalId);
    const signal = demoTourSignals.find((item) => item.id === signalId);
    setDemoActiveHighlightId(signal?.highlights[0]?.id ?? null);
  }

  function selectDisplayedSignal(signalId: number) {
    if (!useDemoTourData) {
      dashboard.selectSignal(signalId);
      return;
    }

    const nextSignalId = demoSelectedSignalId === signalId ? null : signalId;
    setDemoSelectedSignalId(nextSignalId);
    const signal = demoTourSignals.find((item) => item.id === nextSignalId);
    setDemoActiveHighlightId(signal?.highlights[0]?.id ?? null);
  }

  function selectDisplayedHighlight(highlightId: string) {
    if (!useDemoTourData) {
      dashboard.selectHighlight(highlightId);
      return;
    }

    const signal = demoTourSignals.find((item) =>
      item.highlights.some((highlight) => highlight.id === highlightId),
    );
    if (signal) {
      setDemoSelectedSignalId(signal.id);
    }
    setDemoActiveHighlightId(highlightId);
  }

  function selectDisplayedHighlightFromChat(highlightId: string) {
    if (!useDemoTourData) {
      dashboard.selectHighlightFromChat(highlightId);
      return;
    }
    selectDisplayedHighlight(highlightId);
  }

  async function saveDisplayedFeedback(
    _highlightId: string,
    _status: Exclude<SignalStatus, "new">,
    _note: string,
  ) {
    if (!useDemoTourData) {
      await dashboard.saveHighlightFeedback(_highlightId, _status, _note);
    }
  }

  function scheduleSummaryPrompt() {
    if (summaryPromptTimeoutRef.current) {
      window.clearTimeout(summaryPromptTimeoutRef.current);
    }

    summaryPromptTimeoutRef.current = window.setTimeout(() => {
      if (!summaryOpenRef.current) {
        setSummaryPromptOpen(true);
      }
      summaryPromptTimeoutRef.current = null;
    }, 5000);
  }

  function openSummaryAfterPostSurvey() {
    setSummaryPromptOpen(false);
    if (summaryPromptTimeoutRef.current) {
      window.clearTimeout(summaryPromptTimeoutRef.current);
      summaryPromptTimeoutRef.current = null;
    }
    void logInteractionEvent({
      event_type: "summary_opened",
      session_id: dashboard.activeSessionId,
    });
    dashboard.setSummaryOpen(true);
  }

  function dismissSummaryPrompt() {
    setSummaryPromptOpen(false);
  }

  function openSummaryFromPrompt() {
    setSummaryPromptOpen(false);
    void logInteractionEvent({
      event_type: "summary_prompt_accepted",
      session_id: dashboard.activeSessionId,
    });
    void logInteractionEvent({
      event_type: "summary_opened",
      session_id: dashboard.activeSessionId,
    });
    dashboard.setSummaryOpen(true);
  }

  if (dashboard.authLoading || !dashboard.authUser) {
    return (
      <main className="app-shell">
        <div className="goal-empty-state">
          <p>Loading...</p>
        </div>
      </main>
    );
  }

  if (dashboard.goalLoading || !dashboard.goal) {
    return (
      <main className="app-shell">
        <AppTopBar
          isLoggingOut={dashboard.loggingOut}
          onLogout={dashboard.handleLogout}
          role={dashboard.authUser.role}
          username={dashboard.authUser.username}
        />
        <section className="goal-onboarding-panel" aria-label="Add a goal">
          <header className="goal-onboarding-header">
            <div>
              <p className="goal-onboarding-eyebrow">Before the conversation</p>
              <h1>Start with a goal</h1>
            </div>
          </header>

          <div className="goal-onboarding-body">
            {dashboard.goalLoading ? (
              <p>Loading goal...</p>
            ) : (
              <InlineGoalForm
                errorMessage={dashboard.goalError}
                isSaving={dashboard.goalSaving}
                onSubmit={dashboard.saveGoal}
              />
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppTopBar
        isLoggingOut={dashboard.loggingOut}
        onLogout={dashboard.handleLogout}
        onShowTour={openTour}
        role={dashboard.authUser.role}
        username={dashboard.authUser.username}
      />
      <div className="workspace">
        <ConversationPanel
          activeHighlightId={displayedActiveHighlightId}
          currentGoal={dashboard.goal.text}
          forceNewSessionKey={dashboard.newSessionKey}
          goalLoading={dashboard.goalLoading}
          highlights={displayedChatHighlights}
          highlightsVisible={displayedHighlightsVisible}
          newConversationLoading={dashboard.sessionResetting}
          onNewConversation={() => setNewConversationConfirmOpen(true)}
          onProgressChanged={dashboard.loadProgressSignals}
          onSelectHighlight={selectDisplayedHighlightFromChat}
          onSelectSignal={selectDisplayedSignal}
          onSessionComplete={openSummaryAfterPostSurvey}
          onSessionChange={dashboard.setActiveSessionId}
          onSessionReadyChange={setConversationReadyForTour}
          previewMessages={displayedMessages}
          selectedSignalId={displayedSelectedSignalId}
          showTestModeControls={dashboard.authUser.role === "admin"}
        />

        <aside className="insights-panel" aria-label="Progress insights">
          <div className="insights-content" aria-hidden={dashboard.summaryOpen}>
            <h1>Your progress insights</h1>
            {dashboard.goalError && dashboard.goal && (
              <p className="goal-empty-error" role="alert">
                {dashboard.goalError}
              </p>
            )}

            <InsightsContent
              activeHighlightId={displayedActiveHighlightId}
              dashboard={dashboard}
              displaySignals={displayedSignals}
              highlightsVisible={displayedSignalHighlightsVisible}
              onHighlightVisibilityChange={
                useDemoTourData
                  ? () => undefined
                  : dashboard.setSelectedSignalHighlightsVisible
              }
              onSaveFeedback={saveDisplayedFeedback}
              onSelectHighlight={selectDisplayedHighlight}
              onSelectSignal={selectDisplayedSignal}
              selectedSignalId={displayedSelectedSignalId}
              showDemoPreview={useDemoTourData}
              tourActiveTargetId={tourOpen ? TOUR_STEPS[tourStepIndex]?.targetId : undefined}
            />
          </div>

          {dashboard.summaryOpen && (
            <div className="summary-overlay">
              <ProgressSummary
                onClose={() => dashboard.setSummaryOpen(false)}
                progressSignals={displayedSignals}
                sessionId={dashboard.activeSessionId}
              />
            </div>
          )}
        </aside>
      </div>

      {dashboard.goalModalOpen && (
        <GoalModal
          errorMessage={dashboard.goalError}
          initialValue={
            dashboard.goalModalMode === "edit" ? dashboard.goal?.text ?? "" : ""
          }
          isSaving={dashboard.goalSaving}
          mode={dashboard.goalModalMode}
          onClose={() => dashboard.setGoalModalOpen(false)}
          onSubmit={dashboard.saveGoal}
        />
      )}

      {newConversationConfirmOpen && (
        <NewConversationConfirmModal
          isSaving={dashboard.sessionResetting}
          onCancel={() => setNewConversationConfirmOpen(false)}
          onConfirm={async () => {
            await dashboard.startNewSessionSetup();
            setNewConversationConfirmOpen(false);
          }}
        />
      )}

      {summaryPromptOpen && (
        <SummaryPromptModal
          onCancel={dismissSummaryPrompt}
          onViewSummary={openSummaryFromPrompt}
        />
      )}

      {tourOpen && (
        <GuidedTour
          onClose={() => closeTour(true)}
          onSkip={() => closeTour(true)}
          onStepChange={changeTourStep}
          stepIndex={tourStepIndex}
          steps={TOUR_STEPS}
        />
      )}
    </main>
  );
}

type DashboardState = ReturnType<typeof useProgressDashboard>;

function AppTopBar({
  isLoggingOut,
  onLogout,
  onShowTour,
  role,
  username,
}: {
  isLoggingOut: boolean;
  onLogout: () => void;
  onShowTour?: () => void;
  role: "admin" | "participant";
  username: string;
}) {
  return (
    <header className="app-topbar">
      <div className="app-brand">
        <span className="app-brand-mark" aria-hidden="true" />
        <span>Psychosocial Goal Progress</span>
      </div>
      <div className="account-bar">
        <span className="account-name">{username}</span>
        {onShowTour && (
          <button
            className="logout-button tour-replay-button"
            data-tour-id="show-tour-button"
            onClick={onShowTour}
            type="button"
          >
            <Map size={13} />
            Show tour
          </button>
        )}
        {role === "admin" && (
          <Link
            className="logout-button"
            href="/admin"
          >
            Admin
          </Link>
        )}
        <button
          className="logout-button"
          disabled={isLoggingOut}
          onClick={onLogout}
          type="button"
        >
          <LogOut size={13} />
          {isLoggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>
    </header>
  );
}

function NewConversationConfirmModal({
  isSaving,
  onCancel,
  onConfirm,
}: {
  isSaving: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section
        aria-labelledby="new-conversation-title"
        className="confirm-modal"
        role="dialog"
        aria-modal="true"
      >
        <div className="confirm-modal-copy">
          <h2 id="new-conversation-title">Start a new conversation?</h2>
          <p>
            This will archive your current conversation and bring you back to add a new
            goal. Your previous conversation will stay saved with its goal.
          </p>
          <p>
            If you only want to fix or refine your current goal, use Edit instead.
          </p>
        </div>
        <div className="confirm-modal-actions">
          <button disabled={isSaving} onClick={onCancel} type="button">
            Keep current conversation
          </button>
          <button disabled={isSaving} onClick={onConfirm} type="button">
            {isSaving ? "Archiving..." : "Archive and start new"}
          </button>
        </div>
      </section>
    </div>
  );
}

function SummaryPromptModal({
  onCancel,
  onViewSummary,
}: {
  onCancel: () => void;
  onViewSummary: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section
        aria-labelledby="summary-prompt-title"
        className="confirm-modal summary-prompt-modal"
        role="dialog"
        aria-modal="true"
      >
        <div className="confirm-modal-copy">
          <h2 id="summary-prompt-title">View your conversation summary?</h2>
          <p>
            Your conversation is complete. You can review a short recap now, or come
            back to it later with the View Summary button.
          </p>
        </div>
        <div className="confirm-modal-actions">
          <button onClick={onCancel} type="button">
            Not now
          </button>
          <button onClick={onViewSummary} type="button">
            View Summary
          </button>
        </div>
      </section>
    </div>
  );
}

function InsightsContent({
  activeHighlightId,
  dashboard,
  displaySignals,
  highlightsVisible,
  onHighlightVisibilityChange,
  onSaveFeedback,
  onSelectHighlight,
  onSelectSignal,
  selectedSignalId,
  showDemoPreview,
  tourActiveTargetId,
}: {
  activeHighlightId: string | null;
  dashboard: DashboardState;
  displaySignals: ProgressSignal[];
  highlightsVisible: boolean;
  onHighlightVisibilityChange: (visible: boolean) => void;
  onSaveFeedback: (
    highlightId: string,
    status: Exclude<SignalStatus, "new">,
    note: string,
  ) => Promise<void>;
  onSelectHighlight: (highlightId: string) => void;
  onSelectSignal: (id: number) => void;
  selectedSignalId: number | null;
  showDemoPreview: boolean;
  tourActiveTargetId?: string;
}) {
  if (!dashboard.goal) {
    return null;
  }

  return (
    <>
      <GoalReview goal={dashboard.goal} onEditGoal={dashboard.openEditGoalModal} />

      <ProgressInsights
        activeHighlightId={activeHighlightId}
        highlightsVisible={highlightsVisible}
        onHighlightVisibilityChange={onHighlightVisibilityChange}
        onSelectHighlight={onSelectHighlight}
        onSelectSignal={onSelectSignal}
        onSaveFeedback={onSaveFeedback}
        selectedSignalId={selectedSignalId}
        signals={displaySignals}
        tourActiveTargetId={tourActiveTargetId}
      />
      {showDemoPreview && (
        <p className="tour-demo-preview-note">
          Example preview for the tour. Your real progress will appear here during the conversation.
        </p>
      )}

      <div className="summary-trigger">
        <button
          className="summary-trigger-button"
          data-tour-id="summary-button"
          onClick={() => {
            void logInteractionEvent({
              event_type: "summary_opened",
              session_id: dashboard.activeSessionId,
            });
            dashboard.setSummaryOpen(true);
          }}
          type="button"
        >
          View Summary
        </button>
      </div>
    </>
  );
}
