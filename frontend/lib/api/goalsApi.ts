import { getJson, postJson } from "@/lib/api/client";
import type { CurrentGoalResponse, Goal, GoalHistoryResponse, PrototypeResetResponse } from "@/lib/types";

export function getCurrentGoal() {
  return getJson<CurrentGoalResponse>("/api/goals/current");
}

export function createGoal(payload: { text: string }) {
  return postJson<Goal>("/api/goals", payload);
}

export function updateGoal(payload: { text: string }) {
  return postJson<Goal>("/api/goals/current", payload, "PATCH");
}

export function getGoalHistory(goalId: string) {
  return getJson<GoalHistoryResponse>(`/api/goals/${goalId}/versions`);
}

export function archiveCurrentGoal() {
  return postJson<{ status: string; archived_goals: number; archived_sessions: number }>(
    "/api/goals/current/archive",
  );
}

export function resetPrototypeData() {
  return postJson<PrototypeResetResponse>("/api/goals/current", undefined, "DELETE");
}
