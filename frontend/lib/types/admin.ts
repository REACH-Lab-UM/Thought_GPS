export type AdminStats = {
  users: number;
  goals: number;
  goal_versions: number;
  sessions: number;
  messages: number;
  interaction_events?: number;
  progress_feedback?: number;
  progress_signals: number;
  state_ratings?: number;
  summaries: number;
};

export type AdminUserExport = {
  scope: "user";
  user: Record<string, unknown>;
};

export type AdminAllExport = {
  scope: "all";
  stats: AdminStats;
  study_metrics?: StudyMetric[];
  users: Record<string, unknown>[];
};

export type StudyMetric = {
  session_id: string;
  user_id: string;
  username: string;
  app_variant: "goal_progress" | "baseline" | string;
  status: string;
  goal_id: string;
  goal_length_words: number;
  pre_mood: number | null;
  pre_anxiety: number | null;
  pre_stress: number | null;
  post_mood: number | null;
  post_anxiety: number | null;
  post_stress: number | null;
  mood_change: number | null;
  anxiety_change: number | null;
  stress_change: number | null;
  has_pre_rating: boolean;
  has_post_rating: boolean;
  created_at: string;
  last_activity_at: string;
  conversation_duration_seconds: number;
  completed: boolean;
  user_message_count: number;
  user_word_count: number;
  avg_message_length_words: number;
  summary_opened: boolean;
  summary_open_count: number;
  total_insight_count: number;
  awareness_count: number;
  bias_recognition_count: number;
  evidence_integration_count: number;
  reframing_count: number;
  agency_count: number;
  card_open_count: number;
  highlight_click_count: number;
  feedback_count: number;
  feedback_note_count: number;
  summary_prompt_accepted_count: number;
};
