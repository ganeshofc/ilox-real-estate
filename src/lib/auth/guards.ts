import { redirect } from "next/navigation";
import { getAppSession } from "@/lib/auth/session";
import { canAccessAdmin, isDashboardRole, type Permission, hasPermission } from "@/lib/rbac/permissions";

export async function requireUser() {
  const session = await getAppSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireDashboardUser() {
  const session = await requireUser();
  if (!isDashboardRole(session.user.role)) redirect("/");
  return session;
}

export async function requirePermission(permission: Permission) {
  const session = await requireUser();
  if (!hasPermission(session.user.role, permission)) redirect("/dashboard?error=forbidden");
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (!canAccessAdmin(session.user.role)) redirect("/dashboard?error=forbidden");
  return session;
}

export async function requireTenant() {
  const session = await requireDashboardUser();
  const candidate = session.activeOrganizationId || session.memberships[0]?.organizationId;
  if (!candidate) {
    // owners/brokers can operate without org; org is optional for individuals
    return { session, organizationId: undefined as string | undefined };
  }
  if (!session.memberships.some((m) => m.organizationId === candidate)) {
    return { session, organizationId: undefined as string | undefined };
  }
  return { session, organizationId: candidate };
}
