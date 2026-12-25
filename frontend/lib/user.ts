export const USER_NAME = "Rayne";

const USER_ID_STORAGE_KEY = "reflection_user_id";

// Local stand-in for auth until the sign-in panel exists.
export function getOrCreateLocalUserId() {
  const existingUserId = window.localStorage.getItem(USER_ID_STORAGE_KEY);
  if (existingUserId) return existingUserId;

  const nextUserId = window.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random()}`;
  window.localStorage.setItem(USER_ID_STORAGE_KEY, nextUserId);
  return nextUserId;
}
