export const COOKIE_NAME = "app_session_id";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
export const AXIOS_TIMEOUT_MS = 30_000;
export const UNAUTHED_ERR_MSG = 'Please login (10001)';
export const NOT_ADMIN_ERR_MSG = 'You do not have required permission (10002)';

/**
 * Roles allowed through `adminProcedure`. teacher/parent/user are deliberately
 * excluded — those roles must go through role-scoped procedures instead
 * (e.g. parent.*, teacher-portal.*), never the admin-only mutations.
 */
export const ADMIN_ROLES = ["super_admin", "hr_admin", "scheduler_admin"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
