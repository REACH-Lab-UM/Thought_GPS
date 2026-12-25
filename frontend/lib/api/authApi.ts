import { getJson, postJson } from "@/lib/api/client";
import type { AuthUserResponse } from "@/lib/types";

export type LoginRequest = {
  username: string;
  password: string;
};

export function login(payload: LoginRequest) {
  return postJson<AuthUserResponse>("/api/auth/login", payload);
}

export function logout() {
  return postJson<{ status: string }>("/api/auth/logout");
}

export function getMe() {
  return getJson<AuthUserResponse>("/api/auth/me");
}
