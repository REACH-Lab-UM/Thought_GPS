import type { Message } from "@/lib/types";

export function assistantMessage(text: string): Message {
  return {
    id: Date.now() + Math.random(),
    role: "assistant",
    time: "Now",
    segments: [{ text }],
  };
}

export function userMessage(text: string): Message {
  return {
    id: Date.now() + Math.random(),
    role: "user",
    time: "Now",
    segments: [{ text }],
  };
}
