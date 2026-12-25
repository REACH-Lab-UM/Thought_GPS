export type GoalVersion = {
  id: string;
  goal_id: string;
  version_number: number;
  text: string;
  is_current: boolean;
  created_at: string;
};

export type Goal = {
  id: string;
  text: string;
  version_number: number;
  is_current: boolean;
  created_at: string;
  last_updated_at: string;
};

export type CurrentGoalResponse = {
  goal: Goal | null;
};

export type GoalHistoryResponse = {
  versions: GoalVersion[];
};

export type PrototypeResetResponse = {
  status: string;
  deleted_goals: number;
  deleted_sessions: number;
};
