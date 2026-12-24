export const PLATFORM_ACTIONS = [
  { key: "view", label: "View Only" },
  { key: "create", label: "Create" },
  { key: "modify", label: "Modify" },
  { key: "delete", label: "Delete" },
];

export const SIDEBAR_MODULES = [
  { key: "dashboard", label: "Dashboard", description: "Platform overview and live telemetry" },
  { key: "users", label: "User Management", description: "Manage users, roles, and access" },
  { key: "vendors", label: "Vendor Management", description: "Manage vendors and project assignments" },
  { key: "telecallers", label: "Telecaller Management", description: "Manage telecallers, credentials, and region assignments" },
  { key: "projects", label: "Project Management", description: "Manage projects, panels, and admins" },
  { key: "roles", label: "Roles & Permissions", description: "Manage platform roles and privileges" },
  { key: "reports", label: "Reports & Analytics", description: "Generate and export platform reports" },
  { key: "settings", label: "Settings", description: "Profile, security, and platform preferences" },
];

export const ALL_PLATFORM_PERMISSIONS = SIDEBAR_MODULES.flatMap((mod) =>
  PLATFORM_ACTIONS.map((act) => `${mod.key}:${act.key}`)
);

export function normalizeRoleName(rawName) {
  return String(rawName || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function isSuperAdminRoleName(roleName) {
  const norm = normalizeRoleName(roleName);
  return norm === "super_admin" || norm === "superadmin";
}
