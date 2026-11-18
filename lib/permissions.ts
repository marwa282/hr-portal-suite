

export type TeamRole =
  | "OWNER"
  | "ADMIN"
  | "RECRUITER"
  | "VIEWER";

export type Permission =
  // Dashboard & Analytics
  | "dashboard:view"
  | "analytics:view"

  // Jobs
  | "jobs:view"
  | "jobs:create"
  | "jobs:update"
  | "jobs:delete"

  // Candidates
  | "candidates:view"
  | "candidates:create"
  | "candidates:update"
  | "candidates:accept"
  | "candidates:reject"
  | "candidates:delete"

  // Applications (existing permissions preserved)
  | "applications:view"
  | "applications:manage"

  // Team
  | "team:view"
  | "team:invite"
  | "team:remove"
  | "team:manage"

  // Company Settings
  | "settings:view"
  | "settings:update"

  // Billing & Administration
  | "billing:view"
  | "subscription:manage"
  | "audit_logs:view"
  | "backups:manage";

const ROLE_PERMISSIONS: Record<TeamRole, Permission[]> = {
  OWNER: [
    // Dashboard & Analytics
    "dashboard:view",
    "analytics:view",

    // Jobs
    "jobs:view",
    "jobs:create",
    "jobs:update",
    "jobs:delete",

    // Candidates
    "candidates:view",
    "candidates:create",
    "candidates:update",
    "candidates:accept",
    "candidates:reject",
    "candidates:delete",

    // Applications
    "applications:view",
    "applications:manage",

    // Team
    "team:view",
    "team:invite",
    "team:remove",
    "team:manage",

    // Company Settings
    "settings:view",
    "settings:update",

    // Billing & Administration
    "billing:view",
    "subscription:manage",
    "audit_logs:view",
    "backups:manage",
  ],

  ADMIN: [
    // Dashboard & Analytics
    "dashboard:view",
    "analytics:view",

    // Jobs
    "jobs:view",
    "jobs:create",
    "jobs:update",
    "jobs:delete",

    // Candidates
    "candidates:view",
    "candidates:create",
    "candidates:update",
    "candidates:accept",
    "candidates:reject",
    "candidates:delete",

    // Applications
    "applications:view",
    "applications:manage",

    // Team
    "team:view",
    "team:invite",
    "team:remove",
    "team:manage",

    // Company Settings
    "settings:view",
    "settings:update",

    // Billing & Administration
    "billing:view",
    "audit_logs:view",
  ],

  RECRUITER: [
    // Dashboard & Analytics
    "dashboard:view",
    "analytics:view",

    // Jobs
    "jobs:view",
    "jobs:create",
    "jobs:update",

    // Candidates
    "candidates:view",
    "candidates:create",
    "candidates:update",
    "candidates:accept",
    "candidates:reject",

    // Applications
    "applications:view",
    "applications:manage",

    // Company Settings
    "settings:view",
  ],

  VIEWER: [
    // Dashboard & Analytics
    "dashboard:view",
    "analytics:view",

    // Jobs
    "jobs:view",

    // Candidates
    "candidates:view",

    // Applications
    "applications:view",

    // Company Settings
    "settings:view",
  ],
};

export function isTeamRole(role: string): role is TeamRole {
  return (
    role === "OWNER" ||
    role === "ADMIN" ||
    role === "RECRUITER" ||
    role === "VIEWER"
  );
}

export function hasPermission(
  role: string,
  permission: Permission
): boolean {
  if (!isTeamRole(role)) {
    return false;
  }

  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(
  role: string,
  permissions: Permission[]
): boolean {
  return permissions.some((permission) =>
    hasPermission(role, permission)
  );
}

export function hasAllPermissions(
  role: string,
  permissions: Permission[]
): boolean {
  return permissions.every((permission) =>
    hasPermission(role, permission)
  );
}

export function getRolePermissions(
  role: string
): Permission[] {
  if (!isTeamRole(role)) {
    return [];
  }

  return [...ROLE_PERMISSIONS[role]];
}
