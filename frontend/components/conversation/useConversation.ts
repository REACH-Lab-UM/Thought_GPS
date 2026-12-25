"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  completeConversationSession,
  getCurrentConversationSession,
  jumpDevConversationSession,
  startConversationSession,
  submitConversationMessage,
  toErrorMessage,
} from "@/lib/api";
import { assistantMessage, userMessage } from "@/lib/conversation-utils";
import type {
  ConversationMessageRecord,
  FlowState,
  Message,
  SendMessageResponse,
  SessionRead,
} from "@/lib/types";

export type ConversationHookOptions = {
  appVariant?: "goal_progress" | "baseline";
  currentGoal: string | null;
  forceNewSessionKey: number;
  goalLoading: boolean;
  onSessionComplete?: () => void;
  onProgressChanged?: () => void;
  onSessionChange?: (sessionId: string | null) => void;
};

export function useConversation({
  appVariant = "goal_progress",
  currentGoal,
  forceNewSessionKey,
  goalLoading,
  onProgressChanged,
  onSessionChange,
}: ConversationHookOptions) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<SessionRead["status"]>("active");
  const [flowState, setFlowState] = useState<FlowState>("starting");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draftMessage, setDraftMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const didInitializeRef = useRef(false);
  const sessionGoalRef = useRef<string | null>(null);
  const lastNewSessionKeyRef = useRef(forceNewSessionKey);

  useEffect(() => {
    if (goalLoading) return;
    if (!currentGoal) {
      didInitializeRef.current = false;
      sessionGoalRef.current = null;
      setSessionId(null);
      onSessionChange?.(null);
      setSessionStatus("active");
      setFlowState("starting");
      setMessages([]);
      return;
    }
    const shouldForceNewSession = forceNewSessionKey !== lastNewSessionKeyRef.current;
    if (
      !shouldForceNewSession &&
      didInitializeRef.current &&
      sessionGoalRef.current === currentGoal
    ) {
      return;
    }
    didInitializeRef.current = true;
    sessionGoalRef.current = currentGoal;
    lastNewSessionKeyRef.current = forceNewSessionKey;
    void startSession(shouldForceNewSession);
  }, [appVariant, currentGoal, forceNewSessionKey, goalLoading]);

  const composerDisabled = useMemo(
    () => isSubmitting || flowState === "starting",
    [flowState, isSubmitting],
  );

  async function startSession(forceNew = false) {
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      if (!forceNew) {
        const currentSession = await getCurrentConversationSession(appVariant);
        setSessionId(currentSession.session.id);
        onSessionChange?.(currentSession.session.id);
        setSessionStatus(currentSession.session.status);
        setFlowState(flowStateFromBackend(currentSession.session.current_stage));
        setDraftMessage("");
        setMessages(currentSession.messages.map(messageFromRecord));
        return;
      }

      const sessionStart = await startConversationSession({ app_variant: appVariant });
      setSessionId(sessionStart.session.id);
      onSessionChange?.(sessionStart.session.id);
      setSessionStatus(sessionStart.session.status);
      setFlowState(flowStateFromBackend(sessionStart.session.current_stage));
      setDraftMessage("");
      setErrorMessage(sessionStart.llm_warning ?? "");
      setMessages([messageFromRecord(sessionStart.assistant_message)]);
    } catch (requestError) {
      if (!forceNew && toErrorMessage(requestError) === "Session does not exist.") {
        await startSession(true);
        return;
      }

      setErrorMessage(toErrorMessage(requestError));
      setFlowState("thought");
      setMessages([
        assistantMessage(
          "I could not reach the reflection backend. You can still type here, but the structured session needs the backend running on port 8000.",
        ),
      ]);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitMessageText() {
    const text = draftMessage.trim();
    if (!text || composerDisabled) {
      return;
    }

    setDraftMessage("");
    addUserMessage(text);

    try {
      await submitBackendMessage(text);
    } catch {
      // Visible error state is handled by submitBackendMessage.
    }
  }

  async function startDevSession(stage: "thinking_trap" | "reframing") {
    if (!sessionId) {
      setErrorMessage("Start or load a conversation before jumping to a test phase.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const jumpedSession = await jumpDevConversationSession(sessionId, { stage });
      setSessionId(jumpedSession.session.id);
      onSessionChange?.(jumpedSession.session.id);
      setSessionStatus(jumpedSession.session.status);
      setFlowState(flowStateFromBackend(jumpedSession.session.current_stage));
      setDraftMessage("");
      setMessages(jumpedSession.messages.map(messageFromRecord));
      onProgressChanged?.();
    } catch (requestError) {
      const message = toErrorMessage(requestError);
      setErrorMessage(message);
      addAssistantMessage(`I could not jump to that test phase: ${message}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function endConversation() {
    if (!sessionId || isSubmitting || sessionStatus === "completed") {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const completedSession = await completeConversationSession(sessionId);
      setSessionStatus(completedSession.status);
      setFlowState(flowStateFromBackend(completedSession.current_stage));
      onProgressChanged?.();
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitBackendMessage(text: string) {
    if (!sessionId) {
      throw new Error("Session is still starting.");
    }
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const response = await submitConversationMessage(sessionId, text);
      applySessionResponse(response);
    } catch (requestError) {
      const message = toErrorMessage(requestError);
      setErrorMessage(message);
      addAssistantMessage(`I hit a technical issue: ${message}`);
      throw requestError;
    } finally {
      setIsSubmitting(false);
    }
  }

  function addAssistantMessage(text: string) {
    setMessages((current) => [...current, assistantMessage(text)]);
  }

  function addUserMessage(text: string) {
    setMessages((current) => [...current, userMessage(text)]);
  }

  function applySessionResponse(response: SendMessageResponse) {
    setSessionStatus(response.session.status);
    setFlowState(flowStateFromBackend(response.session.current_stage));
    setErrorMessage(response.llm_warning ?? "");
    setMessages((current) => {
      const next = [...current];
      const backendUserMessage = messageFromRecord(response.user_message);
      const optimisticIndex = findOptimisticUserMessageIndex(
        next,
        response.user_message.content,
      );

      if (optimisticIndex >= 0) {
        next[optimisticIndex] = backendUserMessage;
      } else {
        next.push(backendUserMessage);
      }

      next.push(messageFromRecord(response.assistant_message));
      return next;
    });
    onProgressChanged?.();
  }

  return {
    composerDisabled,
    draftMessage,
    errorMessage,
    flowState,
    endConversation,
    isSubmitting,
    messages,
    sessionId,
    sessionStatus,
    setDraftMessage,
    startDevSession,
    submitMessageText,
  };
}

function flowStateFromBackend(state: string): FlowState {
  if (
    state === "thought" ||
    state === "situation" ||
    state === "emotion" ||
    state === "thinking_trap" ||
    state === "reframing" ||
    state === "completed"
  ) {
    return state;
  }
  return "thought";
}

function messageFromRecord(message: ConversationMessageRecord): Message {
  return {
    id: message.id,
    role: message.role,
    time: formatHistoryTime(message.created_at),
    segments: [{ text: message.content }],
  };
}

function formatHistoryTime(createdAt: string) {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return "Earlier";
  return parsed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function findOptimisticUserMessageIndex(currentMessages: Message[], content: string) {
  for (let index = currentMessages.length - 1; index >= 0; index -= 1) {
    const message = currentMessages[index];
    if (message.role !== "user") continue;
    const messageText = message.segments.map((segment) => segment.text).join("");
    if (messageText === content) {
      return index;
    }
  }
  return -1;
}
