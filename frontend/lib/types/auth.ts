export type UserRole = "admin" | "participant";
export type StudyCondition = "goal_progress" | "baseline";

export type AuthUser = {
  id: string;
  username: string;
  role: UserRole;
  study_condition: StudyCondition;
  is_active: boolean;
  created_at: string;
};

export type AuthUserResponse = {
  user: AuthUser;
};

export type UserCreateRequest = {
  username: string;
  password: string;
  role: UserRole;
  study_condition: StudyCondition;
};
