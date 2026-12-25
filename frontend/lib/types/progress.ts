import type { Highlight } from "@/lib/types/conversation";

export type SignalStatus = "new" | "agree" | "disagree" | "unsure";

export type ProgressSignalFeedback = {
  status: Exclude<SignalStatus, "new">;
  note: string;
  updated_at?: string | null;
};

export type ProgressSignal = {
  id: number;
  cardId: string;
  title: string;
  therapyTerm?: string | null;
  stage: string;
  description: string;
  badge?: string;
  planet: string;
  excerpt: string;
  reason: string;
  status: SignalStatus;
  indicator?: string;
  present?: boolean;
  confidence?: number | null;
  messageId?: string | null;
  highlights: Highlight[];
  isLatest?: boolean;
  note?: string;
};

export type ProgressSignalRead = {
  id: string;
  message_id?: string | null;
  excerpt: string;
  confidence: number;
  rationale: string;
  created_at?: string | null;
  feedback?: ProgressSignalFeedback | null;
};

export type ProgressIndicatorRead = {
  indicator: string;
  title: string;
  therapy_term?: string | null;
  stage: string;
  description: string;
  present: boolean;
  highlights: ProgressSignalRead[];
};

export type SummaryItem = {
  id: number;
  indicator?: string;
  title: string;
  therapyTerm?: string | null;
  stage: string;
  description: string;
  planet: string;
};

export type ProgressSignalFeedbackResponse = {
  progress_signal_id: string;
  feedback: ProgressSignalFeedback;
};
