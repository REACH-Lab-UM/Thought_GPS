import { getJson } from "@/lib/api/client";
import type { AdminAllExport, AdminStats, AdminUserExport, StudyMetric } from "@/lib/types";

export function getAdminStats() {
  return getJson<AdminStats>("/api/admin/stats");
}

export function getAdminAllExport() {
  return getJson<AdminAllExport>("/api/admin/export");
}

export function getStudyMetrics() {
  return getJson<StudyMetric[]>("/api/admin/study-metrics");
}

export function getAdminUserData(userId: string) {
  return getJson<AdminUserExport>(`/api/admin/users/${userId}/data`);
}

export function getAdminUserExport(userId: string) {
  return getJson<AdminUserExport>(`/api/admin/users/${userId}/export`);
}
