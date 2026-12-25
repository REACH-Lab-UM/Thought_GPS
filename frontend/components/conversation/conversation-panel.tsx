"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";

import { ConversationComposer } from "@/components/conversation/conversation-composer";
import { MessageBubble } from "@/components/conversation/message-bubble";
import { PanelHeader } from "@/components/conversation/panel-header";
import { SessionStateRatingForm } from "@/components/conversation/session-state-rating";
import { TypingIndicator } from "@/components/conversation/typing-indicator";
import { useConversation } from "@/components/conversation/useConversation";
import {
  getSessionStateRatings,
  saveSessionStateRating,
  toErrorMessage,
} from "@/lib/api";
import type { Highlight, Message } from "@/lib/types";

export type ConversationPanelProps = {
  activeHighlightId: string | null;
  appVariant?: "goal_progress" | "baseline";
  currentGoal: string | null;
  forceNewSessionKey: number;
  goalLoading: boolean;
  highlights: Highlight[];
  highlightsVisible: boolean;
  newConversationLoading: boolean;
  onNewConversation: () => void;
  onProgressChanged?: () => void;
  onSelectHighlight: (highlightId: string) => void;
  onSessionComplete?: () => void;
  onSessionChange?: (sessionId: string | null) => void;
  onSessionReadyChange?: (ready: boolean) => void;
  onSelectSignal: (id: number) => void;
  previewMessages?: Message[];
  selectedSignalId: number | null;
  showNewConversationButton?: boolean;
  showTestModeControls: boolean;
};

export function ConversationPanel({
  activeHighlightId,
  appVariant = "goal_progress",
  currentGoal,
  forceNewSessionKey,
  goalLoading,
  highlights,
  highlightsVisible,
  newConversationLoading,
  onNewConversation,
  onSelectHighlight,
  onSessionComplete,
  onProgressChanged,
  onSessionChange,
  onSessionReadyChange,
  onSelectSignal,
  previewMessages,
  selectedSignalId,
  showNewConversationButton = true,
  showTestModeControls,
}: ConversationPanelProps) {
  const [testModeEnabled, setTestModeEnabled] = useState(false);
  const [preRatingComplete, setPreRatingComplete] = useState(false);
  const [postRatingComplete, setPostRatingComplete] = useState(false);
  const [ratingsLoading, setRatingsLoading] = useState(false);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingError, setRatingError] = useState("");
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const conversation = useConversation({
    appVariant,
    currentGoal,
    forceNewSessionKey,
    goalLoading,
    onProgressChanged,
    onSessionChange,
  });
  const displayedMessages = previewMessages ?? conversation.messages;
  const needsPreRating =
    Boolean(conversation.sessionId) &&
    conversation.sessionStatus !== "completed" &&
    !ratingsLoading &&
    !preRatingComplete;
  const needsPostRating =
    Boolean(conversation.sessionId) &&
    conversation.sessionStatus === "completed" &&
    !ratingsLoading &&
    !postRatingComplete;
  const sessionReady = Boolean(conversation.sessionId) && !needsPreRating && !needsPostRating;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [displayedMessages, conversation.flowState, conversation.isSubmitting]);

  useEffect(() => {
    if (!conversation.sessionId) {
      setPreRatingComplete(false);
      setPostRatingComplete(false);
      setRatingError("");
      return;
    }
    void loadRatings(conversation.sessionId);
  }, [conversation.sessionId]);

  useEffect(() => {
    onSessionReadyChange?.(sessionReady);
  }, [onSessionReadyChange, sessionReady]);

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void conversation.submitMessageText();
  }

  async function loadRatings(sessionId: string) {
    setRatingsLoading(true);
    setRatingError("");
    try {
      const ratings = await getSessionStateRatings(sessionId);
      setPreRatingComplete(Boolean(ratings.pre));
      setPostRatingComplete(Boolean(ratings.post));
    } catch (requestError) {
      setRatingError(toErrorMessage(requestError));
    } finally {
      setRatingsLoading(false);
    }
  }

  async function saveRating(
    phase: "pre" | "post",
    values: { mood: number; anxiety: number; stress: number },
  ) {
    if (!conversation.sessionId || ratingSaving) return;
    setRatingSaving(true);
    setRatingError("");
    try {
      await saveSessionStateRating(conversation.sessionId, phase, values);
      if (phase === "pre") {
        setPreRatingComplete(true);
      } else {
        setPostRatingComplete(true);
        onSessionComplete?.();
      }
    } catch (requestError) {
      setRatingError(toErrorMessage(requestError));
    } finally {
      setRatingSaving(false);
    }
  }

  async function confirmEndConversation() {
    setEndConfirmOpen(false);
    await conversation.endConversation();
  }

  const ratingOverlay = (
    <>
      {endConfirmOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            aria-labelledby="end-conversation-title"
            aria-modal="true"
            className="confirm-modal"
            role="dialog"
          >
            <div className="confirm-modal-copy">
              <h2 id="end-conversation-title">End this conversation?</h2>
              <p>
                Are you sure you want to end the conversation? After this, you will
                answer a few final questions and then continue to the summary.
              </p>
            </div>
            <div className="confirm-modal-actions">
              <button onClick={() => setEndConfirmOpen(false)} type="button">
                Keep talking
              </button>
              <button onClick={confirmEndConversation} type="button">
                End conversation
              </button>
            </div>
          </section>
        </div>
      )}

      {needsPreRating && (
        <div className="session-rating-overlay">
          <SessionStateRatingForm
            errorMessage={ratingError}
            isSaving={ratingSaving}
            onSubmit={(values) => saveRating("pre", values)}
            phase="pre"
          />
        </div>
      )}

      {needsPostRating && (
        <div className="session-rating-overlay">
          <SessionStateRatingForm
            errorMessage={ratingError}
            isSaving={ratingSaving}
            onSubmit={(values) => saveRating("post", values)}
            phase="post"
          />
        </div>
      )}
    </>
  );

  return (
    <>
    <section
      className="conversation-panel"
      aria-label="Conversation"
      data-tour-id="conversation-panel"
    >
      <PanelHeader
        action={
          <ConversationHeaderActions
            isSubmitting={conversation.isSubmitting}
            newConversationLoading={newConversationLoading}
            onEndConversation={() => setEndConfirmOpen(true)}
            onNewConversation={onNewConversation}
            onStartDevSession={conversation.startDevSession}
            onTestModeChange={setTestModeEnabled}
            sessionStatus={conversation.sessionStatus}
            showEndConversationButton={preRatingComplete}
            showNewConversationButton={showNewConversationButton}
            showTestModeControls={showTestModeControls}
            testModeEnabled={testModeEnabled}
          />
        }
        title="Conversation"
      />

      {ratingsLoading && (
        <div className="message-list">
          <div className="conversation-inline-alert">Loading session questions...</div>
        </div>
      )}

      {!ratingsLoading && !needsPreRating && !needsPostRating && (
      <div className="message-list" ref={listRef}>
        {displayedMessages.map((message) => (
          <MessageBubble
            key={message.id}
            activeHighlightId={activeHighlightId}
            highlights={highlights}
            highlightsVisible={highlightsVisible}
            message={message}
            onSelectHighlight={onSelectHighlight}
            onSelectSignal={onSelectSignal}
            selectedSignalId={selectedSignalId}
          />
        ))}

        {conversation.isSubmitting && <TypingIndicator />}

        {conversation.errorMessage && (
          <div className="conversation-inline-alert" role="alert">
            <AlertTriangle size={15} />
            {conversation.errorMessage}
          </div>
        )}
      </div>
      )}

      {!ratingsLoading && !needsPreRating && !needsPostRating && (
      <ConversationComposer
        disabled={conversation.composerDisabled || conversation.sessionStatus === "completed"}
        draftMessage={conversation.draftMessage}
        flowState={conversation.flowState}
        isLoading={conversation.isSubmitting}
        onChange={conversation.setDraftMessage}
        onSubmit={submitMessage}
        showStagePrompt={showTestModeControls}
      />
      )}

    </section>
    {mounted ? createPortal(ratingOverlay, document.body) : null}
    </>
  );
}

function ConversationHeaderActions({
  isSubmitting,
  newConversationLoading,
  onEndConversation,
  onNewConversation,
  onStartDevSession,
  onTestModeChange,
  sessionStatus,
  showEndConversationButton,
  showTestModeControls,
  showNewConversationButton,
  testModeEnabled,
}: {
  isSubmitting: boolean;
  newConversationLoading: boolean;
  onEndConversation: () => void;
  onNewConversation: () => void;
  onStartDevSession: (stage: "thinking_trap" | "reframing") => void;
  onTestModeChange: (enabled: boolean) => void;
  sessionStatus: "active" | "completed" | "abandoned" | "archived";
  showEndConversationButton: boolean;
  showNewConversationButton: boolean;
  showTestModeControls: boolean;
  testModeEnabled: boolean;
}) {
  return (
    <div className="conversation-header-actions">
      {showNewConversationButton && (
        <button
          className="new-session-button"
          disabled={newConversationLoading || isSubmitting}
          onClick={onNewConversation}
          type="button"
        >
          {newConversationLoading ? "Archiving..." : "New conversation"}
        </button>
      )}
      {showEndConversationButton && sessionStatus !== "completed" && (
        <button
          className="end-session-button"
          disabled={isSubmitting}
          onClick={onEndConversation}
          type="button"
        >
          End conversation
        </button>
      )}
      {showTestModeControls && (
        <label className="test-mode-toggle">
          <span>Test mode</span>
          <input
            checked={testModeEnabled}
            onChange={(event) => onTestModeChange(event.target.checked)}
            type="checkbox"
          />
        </label>
      )}
      {showTestModeControls && testModeEnabled && (
        <div className="test-mode-actions">
          <button
            className="new-session-button"
            disabled={isSubmitting}
            onClick={() => onStartDevSession("thinking_trap")}
            title="Temporary dev shortcut"
            type="button"
          >
            Test traps
          </button>
          <button
            className="new-session-button"
            disabled={isSubmitting}
            onClick={() => onStartDevSession("reframing")}
            title="Temporary dev shortcut"
            type="button"
          >
            Test reframe
          </button>
        </div>
      )}
    </div>
  );
}
