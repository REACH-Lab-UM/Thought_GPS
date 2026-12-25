import type { ProgressIndicatorRead, ProgressSignalFeedback } from "@/lib/types/progress";

export type Segment = {
  text: string;
  signalId?: number;
};

export type Highlight = {
  id: string;
  messageId: string;
  excerpt: string;
  color: {
    background: string;
    hover: string;
    active: string;
    border: string;
    underline: string;
  };
  startOffset?: number;
  endOffset?: number;
  confidence?: number | null;
  rationale?: string | null;
  createdAt?: string | null;
  feedback?: ProgressSignalFeedback | null;
  indicator?: string;
  planet?: string;
};

export type Message = {
  id: number | string;
  role: "assistant" | "user";
  time: string;
  segments: Segment[];
};

export type ConversationMessageRecord = {
  id: string;
  role: "assistant" | "user";
  content: string;
  stage: string;
  created_at: string;
};

export type FlowState =
  | "starting"
  | "thought"
  | "situation"
  | "emotion"
  | "thinking_trap"
  | "reframing"
  | "completed";

export type ThinkingTrapLabel =
  | "all_or_nothing"
  | "overgeneralizing"
  | "labeling"
  | "fortune_telling"
  | "mind_reading"
  | "emotional_reasoning"
  | "should_statements"
  | "personalizing"
  | "disqualifying_positive"
  | "catastrophizing"
  | "comparing_and_despairing"
  | "blaming"
  | "negative_feeling_or_emotion";

export type ThinkingTrap = {
  label: ThinkingTrapLabel;
  confidence: number;
  short_explanation: string;
};

export type SessionRead = {
  id: string;
  goal_id: string;
  app_variant?: "goal_progress" | "baseline";
  current_stage: FlowState;
  status: "active" | "completed" | "abandoned" | "archived";
  collected_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type CreateSessionResponse = {
  session: SessionRead;
  assistant_message: ConversationMessageRecord;
  llm_enabled: boolean;
  llm_warning?: string | null;
};

export type SessionWithMessagesResponse = {
  session: SessionRead;
  messages: ConversationMessageRecord[];
};

export type SendMessageResponse = {
  user_message: ConversationMessageRecord;
  assistant_message: ConversationMessageRecord;
  session: SessionRead;
  stage_progress: Record<string, unknown>;
  llm_enabled: boolean;
  llm_warning?: string | null;
};

export type SessionStateRating = {
  id: string;
  session_id: string;
  user_id: string;
  goal_id: string;
  phase: "pre" | "post";
  mood: number;
  anxiety: number;
  stress: number;
  created_at: string;
  updated_at: string;
};

export type SessionStateRatingsResponse = {
  pre: SessionStateRating | null;
  post: SessionStateRating | null;
};

export type SessionSummaryResponse = {
  goal: string;
  overall_summary: string;
  accomplishments: SessionSummaryItem[];
  status: string;
  llm_enabled: boolean;
  llm_warning?: string | null;
};

export type SessionSummaryItem = {
  indicator: string;
  title: string;
  therapy_term?: string | null;
  stage: string;
  description: string;
};

export type ProgressSignalsResponse = {
  signals: ProgressIndicatorRead[];
};
