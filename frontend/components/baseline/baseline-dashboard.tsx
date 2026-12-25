"use client";

import { useEffect, useMemo, useState } from "react";
import { LogOut, Map } from "lucide-react";

import { BaselineSummary } from "@/components/baseline/baseline-summary";
import { ConversationPanel } from "@/components/conversation/conversation-panel";
import { InlineGoalForm } from "@/components/goal-setup/inline-goal-form";
import { GuidedTour, type GuidedTourStep } from "@/components/tour/guided-tour";
import {
  createGoal,
  getCurrentGoal,
  getMe,
  logInteractionEvent,
  logout,
  toErrorMessage,
  updateGoal,
} from "@/lib/api";
import type { AuthUser, Goal } from "@/lib/types";

const BASELINE_TOUR_STEP_IDS = {
  conversation: "conversation-panel",
  goal: "baseline-goal-card",
  summary: "baseline-summary-card",
  showTour: "show-tour-button",
} as const;

const BASELINE_TOUR_STEPS: GuidedTourStep[] = [
  {
    targetId: BASELINE_TOUR_STEP_IDS.conversation,
    title: "Conversation",
    description: "This is where you can talk through your goal and respond to the reflection prompts.",
  },
  {
    targetId: BASELINE_TOUR_STEP_IDS.goal,
    title: "Your Goal",
    description: "Your goal stays here so you can keep the conversation connected to what you wanted to work on.",
  },
  {
    targetId: BASELINE_TOUR_STEP_IDS.summary,
    title: "Conversation Summary",
    description: "When you are ready, you can open a short recap of what you talked about.",
  },
  {
    targetId: BASELINE_TOUR_STEP_IDS.showTour,
    title: "Show Tour",
    description: "You can click Show tour here anytime to see this guide again.",
  },
];

export function BaselineDashboard() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalError, setGoalError] = useState("");
  const [goalLoading, setGoalLoading] = useState(true);
  const [goalSaving, setGoalSaving] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [conversationReadyForTour, setConversationReadyForTour] = useState(false);
  const tourStorageKey = useMemo(
    () => authUser ? `baseline-tour-complete-${authUser.id}` : null,
    [authUser],
  );

  useEffect(() => {
    void loadAuth();
  }, []);

  useEffect(() => {
    if (authUser) {
      void loadGoal();
    }
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !goal || goalLoading || !conversationReadyForTour || !tourStorageKey) {
      return;
    }

    if (window.localStorage.getItem(tourStorageKey) === "true") {
      return;
    }

    setTourStepIndex(0);
    setTourOpen(true);
  }, [authUser, conversationReadyForTour, goal, goalLoading, tourStorageKey]);

  async function loadAuth() {
    setAuthLoading(true);
    try {
      const response = await getMe();
      if (response.user.role !== "admin" && response.user.study_condition !== "baseline") {
        window.location.href = "/x";
        return;
      }
      setAuthUser(response.user);
    } catch {
      window.location.href = "/login";
    } finally {
      setAuthLoading(false);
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

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      window.location.href = "/login";
    }
  }

  async function saveGoal(goalText: string) {
    const nextGoal = goalText.trim();
    if (!nextGoal || goalSaving) return;

    setGoalSaving(true);
    setGoalError("");
    try {
      const savedGoal = goal ? await updateGoal({ text: nextGoal }) : await createGoal({ text: nextGoal });
      setGoal(savedGoal);
      setSummaryOpen(false);
    } catch (requestError) {
      setGoalError(toErrorMessage(requestError));
    } finally {
      setGoalSaving(false);
    }
  }

  function openTour() {
    setTourStepIndex(0);
    setTourOpen(true);
  }

  function closeTour(markComplete: boolean) {
    setTourOpen(false);
    if (markComplete && tourStorageKey) {
      window.localStorage.setItem(tourStorageKey, "true");
    }
  }

  if (authLoading || !authUser) {
    return (
      <main className="app-shell">
        <div className="goal-empty-state">
          <p>Loading...</p>
        </div>
      </main>
    );
  }

  if (goalLoading) {
    return (
      <main className="app-shell">
        <BaselineTopBar
          isLoggingOut={loggingOut}
          onLogout={handleLogout}
          username={authUser.username}
        />
        <div className="goal-empty-state">
          <p>Loading goal...</p>
        </div>
      </main>
    );
  }

  if (!goal) {
    return (
      <main className="app-shell">
        <BaselineTopBar
          isLoggingOut={loggingOut}
          onLogout={handleLogout}
          username={authUser.username}
        />
        <section className="goal-onboarding-panel" aria-label="Add a goal">
          <header className="goal-onboarding-header">
            <div>
              <p className="goal-onboarding-eyebrow">Before the conversation</p>
              <h1>Start with a goal</h1>
            </div>
          </header>

          <div className="goal-onboarding-body">
            <InlineGoalForm
              errorMessage={goalError}
              isSaving={goalSaving}
              onSubmit={saveGoal}
            />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <BaselineTopBar
        isLoggingOut={loggingOut}
        onLogout={handleLogout}
        onShowTour={openTour}
        username={authUser.username}
      />

      <div className="baseline-workspace">
        <ConversationPanel
          activeHighlightId={null}
          appVariant="baseline"
          currentGoal={goal?.text ?? null}
          forceNewSessionKey={0}
          goalLoading={goalLoading}
          highlights={[]}
          highlightsVisible={false}
          newConversationLoading={false}
          onNewConversation={() => undefined}
          onSelectHighlight={() => undefined}
          onSelectSignal={() => undefined}
          onSessionComplete={() => {
            void logInteractionEvent({
              event_type: "summary_opened",
              session_id: activeSessionId,
            });
            setSummaryOpen(true);
          }}
          onSessionChange={(sessionId) => {
            setActiveSessionId(sessionId);
            setSummaryOpen(false);
          }}
          onSessionReadyChange={setConversationReadyForTour}
          selectedSignalId={null}
          showNewConversationButton={false}
          showTestModeControls={false}
        />

        <aside className="baseline-side-panel" aria-label="Baseline controls">
          <section className="baseline-goal-card" data-tour-id="baseline-goal-card">
            <h1>Your goal</h1>
            <p>{goal?.text ?? "Loading goal..."}</p>
          </section>

          <section className="baseline-summary-card" data-tour-id="baseline-summary-card">
            <h2>Conversation summary</h2>
            <p>When you are ready, view a recap of this conversation.</p>
            <button
              className="summary-trigger-button"
              disabled={!activeSessionId}
              onClick={() => {
                void logInteractionEvent({
                  event_type: "summary_opened",
                  session_id: activeSessionId,
                });
                setSummaryOpen(true);
              }}
              type="button"
            >
              View Summary
            </button>
          </section>

          {summaryOpen && (
            <div className="baseline-summary-overlay">
              <BaselineSummary
                onClose={() => setSummaryOpen(false)}
                sessionId={activeSessionId}
              />
            </div>
          )}
        </aside>
      </div>

      {tourOpen && (
        <GuidedTour
          onClose={() => closeTour(true)}
          onSkip={() => closeTour(true)}
          onStepChange={setTourStepIndex}
          stepIndex={tourStepIndex}
          steps={BASELINE_TOUR_STEPS}
        />
      )}
    </main>
  );
}

function BaselineTopBar({
  isLoggingOut,
  onLogout,
  onShowTour,
  username,
}: {
  isLoggingOut: boolean;
  onLogout: () => void;
  onShowTour?: () => void;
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
