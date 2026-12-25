"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { Download, Pencil } from "lucide-react";

import { useAdminPage } from "@/components/admin/useAdminPage";
import type {
  AdminStats,
  AdminUserExport,
  AuthUser,
  StudyCondition,
  StudyMetric,
  UserRole,
} from "@/lib/types";

export function AdminPage() {
  const {
    authUser,
    downloadAllData,
    downloadStudyMetricsCsv,
    downloadUserData,
    errorMessage,
    filteredUsers,
    handleLogout,
    isLoading,
    isResetting,
    isSaving,
    password,
    resetPassword,
    resetUserId,
    role,
    selectedUser,
    selectedUserData,
    selectedUserId,
    selectUser,
    setPassword,
    setResetPassword,
    setResetUserId,
    setRole,
    setStudyCondition,
    setUsername,
    setUserSearch,
    stats,
    studyCondition,
    studyMetrics,
    submitResetPassword,
    submitUser,
    username,
    users,
    userSearch,
  } = useAdminPage();

  if (isLoading) {
    return (
      <main className="admin-page">
        <p className="admin-page-status">Loading admin...</p>
      </main>
    );
  }

  if (!authUser || authUser.role !== "admin") {
    return (
      <main className="admin-page">
        <section className="admin-denied">
          <h1>Admin access required</h1>
          <p>{errorMessage || "This page is only available to admin users."}</p>
          <Link href="/x">Back to app</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-page-header">
        <div>
          <h1>Admin</h1>
          <p>Manage users and review saved data.</p>
        </div>
        <div className="admin-page-actions">
          <span>{authUser.username}</span>
          <Link href={authUser.study_condition === "baseline" ? "/y" : "/x"}>
            Back to app
          </Link>
          <button onClick={handleLogout} type="button">
            Log out
          </button>
        </div>
      </header>

      {errorMessage && (
        <p className="admin-page-error" role="alert">
          {errorMessage}
        </p>
      )}

      <CreateUserSection
        isSaving={isSaving}
        onPasswordChange={setPassword}
        onRoleChange={setRole}
        onStudyConditionChange={setStudyCondition}
        onSubmit={submitUser}
        onUsernameChange={setUsername}
        password={password}
        role={role}
        studyCondition={studyCondition}
        username={username}
      />

      <DatabaseSection onDownloadAllData={downloadAllData} stats={stats} />

      <StudyMetricsSection
        metrics={studyMetrics}
        onDownloadCsv={downloadStudyMetricsCsv}
      />

      <UserWorkspace
        filteredUsers={filteredUsers}
        onDownloadUserData={downloadUserData}
        onResetPassword={setResetUserId}
        onSearchChange={setUserSearch}
        onSelectUser={selectUser}
        searchValue={userSearch}
        selectedUser={selectedUser}
        selectedUserData={selectedUserData}
        selectedUserId={selectedUserId}
      />

      {resetUserId && (
        <ResetPasswordModal
          isResetting={isResetting}
          onCancel={() => setResetUserId(null)}
          onPasswordChange={setResetPassword}
          onSubmit={submitResetPassword}
          password={resetPassword}
          username={users.find((user) => user.id === resetUserId)?.username ?? "this user"}
        />
      )}
    </main>
  );
}

function StudyMetricsSection({
  metrics,
  onDownloadCsv,
}: {
  metrics: StudyMetric[];
  onDownloadCsv: () => void;
}) {
  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <div>
          <h2>Study Metrics</h2>
          <p>Session-level engagement and insight metrics for baseline and goal progress.</p>
        </div>
        <button disabled={!metrics.length} onClick={onDownloadCsv} type="button">
          Download CSV
        </button>
      </div>
      <div className="admin-metrics-table-view">
        <div className="admin-metrics-table-head" role="row">
          <span>User</span>
          <span>Condition</span>
          <span>Done</span>
          <span>Duration</span>
          <span>Msgs</span>
          <span>Words</span>
          <span>Avg</span>
          <span>Goal</span>
          <span>Pre M</span>
          <span>Pre A</span>
          <span>Pre S</span>
          <span>Post M</span>
          <span>Post A</span>
          <span>Post S</span>
          <span>Δ M</span>
          <span>Δ A</span>
          <span>Δ S</span>
          <span>Summary</span>
          <span>Insights</span>
          <span>Aware</span>
          <span>Pattern</span>
          <span>Facts</span>
          <span>Balance</span>
          <span>Agency</span>
          <span>Cards</span>
          <span>Highlights</span>
          <span>Feedback</span>
          <span>Notes</span>
          <span>Prompt</span>
        </div>
        {metrics.map((metric) => (
          <div className="admin-metrics-table-row" key={metric.session_id} role="row">
            <span title={metric.username}>{metric.username}</span>
            <small>{formatStudyCondition(metric.app_variant as StudyCondition)}</small>
            <small>{metric.completed ? "Yes" : "No"}</small>
            <small>{formatDuration(metric.conversation_duration_seconds)}</small>
            <small>{metric.user_message_count}</small>
            <small>{metric.user_word_count}</small>
            <small>{metric.avg_message_length_words}</small>
            <small>{metric.goal_length_words}</small>
            <small>{formatOptionalNumber(metric.pre_mood)}</small>
            <small>{formatOptionalNumber(metric.pre_anxiety)}</small>
            <small>{formatOptionalNumber(metric.pre_stress)}</small>
            <small>{formatOptionalNumber(metric.post_mood)}</small>
            <small>{formatOptionalNumber(metric.post_anxiety)}</small>
            <small>{formatOptionalNumber(metric.post_stress)}</small>
            <small>{formatOptionalNumber(metric.mood_change)}</small>
            <small>{formatOptionalNumber(metric.anxiety_change)}</small>
            <small>{formatOptionalNumber(metric.stress_change)}</small>
            <small>{metric.summary_opened ? "Yes" : "No"}</small>
            <small>{metric.total_insight_count}</small>
            <small>{metric.awareness_count}</small>
            <small>{metric.bias_recognition_count}</small>
            <small>{metric.evidence_integration_count}</small>
            <small>{metric.reframing_count}</small>
            <small>{metric.agency_count}</small>
            <small>{metric.card_open_count}</small>
            <small>{metric.highlight_click_count}</small>
            <small>{metric.feedback_count}</small>
            <small>{metric.feedback_note_count}</small>
            <small>{metric.summary_prompt_accepted_count}</small>
          </div>
        ))}
        {!metrics.length && (
          <div className="admin-user-table-empty">No study metrics yet.</div>
        )}
      </div>
    </section>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}m ${remainder}s`;
}

function formatOptionalNumber(value: number | null) {
  return value === null ? "-" : value;
}

function CreateUserSection({
  isSaving,
  onPasswordChange,
  onRoleChange,
  onStudyConditionChange,
  onSubmit,
  onUsernameChange,
  password,
  role,
  studyCondition,
  username,
}: {
  isSaving: boolean;
  onPasswordChange: (value: string) => void;
  onRoleChange: (value: UserRole) => void;
  onStudyConditionChange: (value: StudyCondition) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onUsernameChange: (value: string) => void;
  password: string;
  role: UserRole;
  studyCondition: StudyCondition;
  username: string;
}) {
  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2>Create user</h2>
      </div>
      <form className="admin-page-form" onSubmit={onSubmit}>
        <label>
          <span>Username</span>
          <input
            autoComplete="username"
            maxLength={80}
            onChange={(event) => onUsernameChange(event.target.value)}
            required
            value={username}
          />
        </label>
        <label>
          <span>Password</span>
          <input
            autoComplete="new-password"
            maxLength={200}
            onChange={(event) => onPasswordChange(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        <label>
          <span>Role</span>
          <select
            onChange={(event) =>
              onRoleChange(event.target.value === "admin" ? "admin" : "participant")
            }
            value={role}
          >
            <option value="participant">Participant</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <label>
          <span>Study condition</span>
          <select
            onChange={(event) =>
              onStudyConditionChange(
                event.target.value === "baseline" ? "baseline" : "goal_progress",
              )
            }
            value={studyCondition}
          >
            <option value="goal_progress">Goal progress</option>
            <option value="baseline">Baseline</option>
          </select>
        </label>
        <button disabled={isSaving} type="submit">
          {isSaving ? "Creating..." : "Create user"}
        </button>
      </form>
    </section>
  );
}

function DatabaseSection({
  onDownloadAllData,
  stats,
}: {
  onDownloadAllData: () => void;
  stats: AdminStats | null;
}) {
  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2>Database</h2>
        <button onClick={onDownloadAllData} type="button">
          Download all data
        </button>
      </div>
      {stats && (
        <div className="admin-stats-grid">
          {Object.entries(stats).map(([label, value]) => (
            <div className="admin-stat" key={label}>
              <strong>{value}</strong>
              <span>{label.replaceAll("_", " ")}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function UserWorkspace({
  filteredUsers,
  onDownloadUserData,
  onResetPassword,
  onSearchChange,
  onSelectUser,
  searchValue,
  selectedUser,
  selectedUserData,
  selectedUserId,
}: {
  filteredUsers: AuthUser[];
  onDownloadUserData: (user: AuthUser) => void;
  onResetPassword: (userId: string) => void;
  onSearchChange: (value: string) => void;
  onSelectUser: (userId: string) => void;
  searchValue: string;
  selectedUser: AuthUser | null;
  selectedUserData: AdminUserExport | null;
  selectedUserId: string | null;
}) {
  return (
    <section className="admin-user-workspace">
      <UsersPanel
        filteredUsers={filteredUsers}
        onDownloadUserData={onDownloadUserData}
        onResetPassword={onResetPassword}
        onSearchChange={onSearchChange}
        onSelectUser={onSelectUser}
        searchValue={searchValue}
        selectedUserId={selectedUserId}
      />
      <UserDataPanel
        onDownloadUserData={onDownloadUserData}
        selectedUser={selectedUser}
        selectedUserData={selectedUserData}
      />
    </section>
  );
}

function UsersPanel({
  filteredUsers,
  onDownloadUserData,
  onResetPassword,
  onSearchChange,
  onSelectUser,
  searchValue,
  selectedUserId,
}: {
  filteredUsers: AuthUser[];
  onDownloadUserData: (user: AuthUser) => void;
  onResetPassword: (userId: string) => void;
  onSearchChange: (value: string) => void;
  onSelectUser: (userId: string) => void;
  searchValue: string;
  selectedUserId: string | null;
}) {
  return (
    <div className="admin-section admin-users-panel">
      <div className="admin-section-header">
        <h2>Users</h2>
      </div>
      <label className="admin-user-search">
        <span>Search users</span>
        <input
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by username, role, condition, or status"
          type="search"
          value={searchValue}
        />
      </label>
      <div className="admin-user-table-view">
        <div className="admin-user-table-head" role="row">
          <span>User</span>
          <span>Role</span>
          <span>Condition</span>
          <span>Status</span>
          <span>Record</span>
          <span>Edit</span>
        </div>
        {filteredUsers.map((user) => (
          <UserRow
            key={user.id}
            onDownloadUserData={onDownloadUserData}
            onResetPassword={onResetPassword}
            onSelectUser={onSelectUser}
            selected={user.id === selectedUserId}
            user={user}
          />
        ))}
        {!filteredUsers.length && (
          <div className="admin-user-table-empty">No users match this search.</div>
        )}
      </div>
    </div>
  );
}

function UserRow({
  onDownloadUserData,
  onResetPassword,
  onSelectUser,
  selected,
  user,
}: {
  onDownloadUserData: (user: AuthUser) => void;
  onResetPassword: (userId: string) => void;
  onSelectUser: (userId: string) => void;
  selected: boolean;
  user: AuthUser;
}) {
  return (
    <div
      className={selected ? "admin-user-table-row active" : "admin-user-table-row"}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          void onSelectUser(user.id);
        }
      }}
      onClick={() => void onSelectUser(user.id)}
      role="button"
      tabIndex={0}
    >
      <span>{user.username}</span>
      <small>{user.role}</small>
      <small>{formatStudyCondition(user.study_condition)}</small>
      <small>{user.is_active ? "Active" : "Inactive"}</small>
      <span className="admin-table-action-cell">
        <button
          aria-label={`Download ${user.username} data`}
          className="admin-icon-action"
          onClick={(event) => {
            event.stopPropagation();
            void onDownloadUserData(user);
          }}
          title="Download user data"
          type="button"
        >
          <Download size={15} />
        </button>
      </span>
      <span className="admin-table-action-cell">
        <button
          aria-label={`Reset ${user.username} password`}
          className="admin-icon-action"
          onClick={(event) => {
            event.stopPropagation();
            onResetPassword(user.id);
          }}
          title="Reset password"
          type="button"
        >
          <Pencil size={15} />
        </button>
      </span>
    </div>
  );
}

function formatStudyCondition(condition: StudyCondition) {
  return condition === "baseline" ? "Baseline" : "Goal progress";
}

function UserDataPanel({
  onDownloadUserData,
  selectedUser,
  selectedUserData,
}: {
  onDownloadUserData: (user: AuthUser) => void;
  selectedUser: AuthUser | null;
  selectedUserData: AdminUserExport | null;
}) {
  return (
    <div className="admin-section admin-data-panel">
      <div className="admin-section-header">
        <div>
          <h2>{selectedUser ? selectedUser.username : "User data"}</h2>
          <p>User data is view/download only.</p>
        </div>
        {selectedUser && (
          <div className="admin-section-actions">
            <button onClick={() => void onDownloadUserData(selectedUser)} type="button">
              Download user data
            </button>
          </div>
        )}
      </div>

      {selectedUserData ? (
        <pre className="admin-json-view">
          {JSON.stringify(selectedUserData.user, null, 2)}
        </pre>
      ) : (
        <p className="admin-page-status">Select a user to view data.</p>
      )}
    </div>
  );
}

function ResetPasswordModal({
  isResetting,
  onCancel,
  onPasswordChange,
  onSubmit,
  password,
  username,
}: {
  isResetting: boolean;
  onCancel: () => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  password: string;
  username: string;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <form className="admin-reset-modal" onSubmit={onSubmit}>
        <h2>Reset password</h2>
        <p>Set a new password for {username}.</p>
        <label>
          <span>New password</span>
          <input
            autoComplete="new-password"
            maxLength={200}
            onChange={(event) => onPasswordChange(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        <div>
          <button onClick={onCancel} type="button">
            Cancel
          </button>
          <button disabled={isResetting} type="submit">
            {isResetting ? "Resetting..." : "Reset password"}
          </button>
        </div>
      </form>
    </div>
  );
}
