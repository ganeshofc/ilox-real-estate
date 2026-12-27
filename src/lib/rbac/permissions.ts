export type UserRole = "customer" | "owner" | "broker" | "agency_admin" | "agency_staff" | "super_admin";
export type OrgRole = "owner" | "admin" | "manager" | "agent";

export type Permission =
  | "property.view_own"
  | "property.create"
  | "property.edit"
  | "property.delete"
  | "property.publish"
  | "property.verify"
  | "property.moderate"
  | "lead.view"
  | "lead.manage"
  | "org.manage"
  | "org.member.manage"
  | "integration.manage"
  | "admin.access"
  | "billing.manage";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  customer: [],
  owner: ["property.view_own","property.create","property.edit","property.delete","property.publish","lead.view","lead.manage","integration.manage","billing.manage"],
  broker: ["property.view_own","property.create","property.edit","property.delete","property.publish","lead.view","lead.manage","integration.manage","billing.manage"],
  agency_admin: ["property.view_own","property.create","property.edit","property.delete","property.publish","lead.view","lead.manage","org.manage","org.member.manage","integration.manage","billing.manage"],
  agency_staff: ["property.view_own","property.create","property.edit","property.publish","lead.view","lead.manage"],
  super_admin: ["property.view_own","property.create","property.edit","property.delete","property.publish","property.verify","property.moderate","lead.view","lead.manage","org.manage","org.member.manage","integration.manage","admin.access","billing.manage"],
};

export function hasPermission(role: string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role as UserRole];
  return !!perms?.includes(permission);
}

export function isDashboardRole(role: string | undefined | null) {
  return role === "owner" || role === "broker" || role === "agency_admin" || role === "agency_staff" || role === "super_admin";
}

export function canManageProperty(role: string | undefined | null) {
  return hasPermission(role, "property.edit");
}

export function canAccessAdmin(role: string | undefined | null) {
  return role === "super_admin";
}

// Backward-compatible helper used by older tests; tenant boundary is enforced server-side/DB.
export function canAccessTenant(membershipTenantId: string, targetTenantId: string) {
  return membershipTenantId === targetTenantId;
}
