import { postJson } from "@/lib/api/client";

export type InteractionEventType =
  | "summary_opened"
  | "progress_card_opened"
  | "progress_highlight_clicked"
  | "summary_prompt_accepted";

export function logInteractionEvent(payload: {
  event_payload?: Record<string, unknown>;
  event_type: InteractionEventType;
  session_id?: string | null;
}) {
  if (!payload.session_id) {
    return Promise.resolve();
  }
  return postJson("/api/interactions", {
    event_payload: payload.event_payload ?? {},
    event_type: payload.event_type,
    session_id: payload.session_id,
  });
}
