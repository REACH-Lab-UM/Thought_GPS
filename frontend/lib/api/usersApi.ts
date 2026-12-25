import { getJson, postJson } from "@/lib/api/client";
import type { AuthUser, UserCreateRequest } from "@/lib/types";

export function getUsers() {
  return getJson<AuthUser[]>("/api/users");
}

export function createUser(payload: UserCreateRequest) {
  return postJson<AuthUser>("/api/users", payload);
}

export function resetUserPassword(userId: string, payload: { password: string }) {
  return postJson<AuthUser>(`/api/users/${userId}/reset-password`, payload);
}
