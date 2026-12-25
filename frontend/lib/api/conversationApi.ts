import { getJson, postJson } from "@/lib/api/client";
import type {
  ConversationMessageRecord,
  CreateSessionResponse,
  ProgressSignalFeedbackResponse,
  ProgressSignalsResponse,
  SendMessageResponse,
  SessionRead,
  SessionStateRating,
  SessionStateRatingsResponse,
  SessionSummaryResponse,
  SessionWithMessagesResponse,
} from "@/lib/types";

export function startConversationSession(
  payload: { app_variant?: "goal_progress" | "baseline"; goal_id?: string } = {},
) {
  return postJson<CreateSessionResponse>("/api/sessions", payload);
}

export function getConversationSession(sessionId: string) {
  return getJson<SessionRead>(`/api/sessions/${sessionId}`);
}

export function completeConversationSession(sessionId: string) {
  return postJson<SessionRead>(`/api/sessions/${sessionId}/complete`, {});
}

export function getCurrentConversationSession(
  appVariant: "goal_progress" | "baseline" = "goal_progress",
) {
  return getJson<SessionWithMessagesResponse>(
    `/api/sessions/current?app_variant=${appVariant}`,
  );
}

export function seedDevConversationSession(payload: { stage: string; goal_id?: string }) {
  return postJson<SessionWithMessagesResponse>("/api/sessions/dev/seed", payload);
}

export function jumpDevConversationSession(sessionId: string, payload: { stage: string }) {
  return postJson<SessionWithMessagesResponse>(`/api/sessions/${sessionId}/dev/jump`, payload);
}

export function getConversationMessages(sessionId: string) {
  return getJson<ConversationMessageRecord[]>(`/api/sessions/${sessionId}/messages`);
}

export function getConversationSummary(sessionId: string) {
  return getJson<SessionSummaryResponse>(`/api/sessions/${sessionId}/summary`);
}

export function getConversationProgressSignals(sessionId: string) {
  return getJson<ProgressSignalsResponse>(`/api/sessions/${sessionId}/progress-signals`);
}

export function getSessionStateRatings(sessionId: string) {
  return getJson<SessionStateRatingsResponse>(`/api/sessions/${sessionId}/state-ratings`);
}

export function saveSessionStateRating(
  sessionId: string,
  phase: "pre" | "post",
  payload: { mood: number; anxiety: number; stress: number },
) {
  return postJson<SessionStateRating>(
    `/api/sessions/${sessionId}/state-ratings/${phase}`,
    payload,
    "PUT",
  );
}

export function saveProgressSignalFeedback(
  sessionId: string,
  progressSignalId: string,
  payload: { note: string; status: "agree" | "disagree" | "unsure" },
) {
  return postJson<ProgressSignalFeedbackResponse>(
    `/api/sessions/${sessionId}/progress-signals/${progressSignalId}/feedback`,
    payload,
    "PUT",
  );
}

export function submitConversationMessage(sessionId: string, text: string) {
  return postJson<SendMessageResponse>(`/api/sessions/${sessionId}/messages`, {
    content: text,
  });
}
