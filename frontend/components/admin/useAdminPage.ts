"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  createUser,
  getAdminAllExport,
  getAdminStats,
  getAdminUserData,
  getAdminUserExport,
  getMe,
  getStudyMetrics,
  getUsers,
  logout,
  resetUserPassword,
  toErrorMessage,
} from "@/lib/api";
import type {
  AdminStats,
  AdminUserExport,
  AuthUser,
  StudyMetric,
  StudyCondition,
  UserRole,
} from "@/lib/types";

export function useAdminPage() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [studyMetrics, setStudyMetrics] = useState<StudyMetric[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedUserData, setSelectedUserData] = useState<AdminUserExport | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("participant");
  const [studyCondition, setStudyCondition] = useState<StudyCondition>("goal_progress");
  const [userSearch, setUserSearch] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const selectedUser = useMemo(
    () => users.find((user) => user.id === selectedUserId) ?? null,
    [selectedUserId, users],
  );
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => {
      const status = user.is_active ? "active" : "inactive";
      return [user.username, user.role, user.study_condition, status].some((value) =>
        value.toLowerCase().includes(query),
      );
    });
  }, [userSearch, users]);

  useEffect(() => {
    void loadAdminPage();
  }, []);

  async function loadAdminPage() {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const me = await getMe();
      if (me.user.role !== "admin") {
        setAuthUser(me.user);
        setErrorMessage("Admin access required.");
        return;
      }
      setAuthUser(me.user);
      const [usersResponse, statsResponse, metricsResponse] = await Promise.all([
        getUsers(),
        getAdminStats(),
        getStudyMetrics(),
      ]);
      setUsers(usersResponse);
      setStats(statsResponse);
      setStudyMetrics(metricsResponse);
      setSelectedUserId(usersResponse[0]?.id ?? null);
      if (usersResponse[0]) {
        setSelectedUserData(await getAdminUserData(usersResponse[0].id));
      }
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage("");
    try {
      const createdUser = await createUser({
        username,
        password,
        role,
        study_condition: studyCondition,
      });
      setUsers((current) => [...current, createdUser]);
      const [statsResponse, metricsResponse] = await Promise.all([
        getAdminStats(),
        getStudyMetrics(),
      ]);
      setStats(statsResponse);
      setStudyMetrics(metricsResponse);
      setUsername("");
      setPassword("");
      setRole("participant");
      setStudyCondition("goal_progress");
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function selectUser(userId: string) {
    setSelectedUserId(userId);
    setSelectedUserData(null);
    setErrorMessage("");
    try {
      setSelectedUserData(await getAdminUserData(userId));
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    }
  }

  async function submitResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetUserId) return;
    setIsResetting(true);
    setErrorMessage("");
    try {
      const updatedUser = await resetUserPassword(resetUserId, { password: resetPassword });
      setUsers((current) =>
        current.map((user) => (user.id === updatedUser.id ? updatedUser : user)),
      );
      setResetPassword("");
      setResetUserId(null);
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    } finally {
      setIsResetting(false);
    }
  }

  async function handleLogout() {
    await logout();
    window.location.href = "/login";
  }

  async function downloadAllData() {
    const data = await getAdminAllExport();
    downloadJson(data, `psychosocial-export-all-${today()}.json`);
  }

  async function downloadUserData(user: AuthUser) {
    const data = await getAdminUserExport(user.id);
    downloadJson(data, `psychosocial-export-user-${user.username}-${today()}.json`);
  }

  function downloadStudyMetricsCsv() {
    downloadCsv(studyMetrics, `psychosocial-study-metrics-${today()}.csv`);
  }

  return {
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
  };
}

function downloadCsv(rows: Record<string, unknown>[], filename: string) {
  if (!rows.length) {
    downloadText("", filename, "text/csv");
    return;
  }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => csvEscape(row[header])).join(","),
    ),
  ].join("\n");
  downloadText(csv, filename, "text/csv");
}

function csvEscape(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadJson(data: unknown, filename: string) {
  downloadText(JSON.stringify(data, null, 2), filename, "application/json");
}

function downloadText(text: string, filename: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}
