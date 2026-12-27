import { createSupabaseServerClient } from "@/lib/supabase/server";
import { env, liveIntegrationsStatus } from "@/lib/config/env";
import { getDevSession } from "@/lib/auth/dev-session";
import type { UserRole } from "@/lib/rbac/permissions";

export type AppSession = {
  mode: "live" | "local";
  user: { id: string; email: string; fullName?: string; role: UserRole; phone?: string; city?: string };
  memberships: { organizationId: string; organizationName: string; slug?: string; role: string }[];
  activeOrganizationId?: string;
};

export async function getAppSession(): Promise<AppSession | null> {
  const status = liveIntegrationsStatus();
  if (status.liveAuth) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return null;
    // Never trust self-asserted signup metadata for privileged role.
    let role: UserRole = "customer";
    if (env.liveDbEnabled) {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      const dbRole = (profile as { role?: UserRole } | null)?.role;
      if (dbRole && (["customer","owner","broker","agency_admin","agency_staff","super_admin"] as string[]).includes(dbRole)) role = dbRole;
    }
    // Memberships will be resolved from DB once live DB is enabled; keep safe empty default.
    return {
      mode: "live",
      user: {
        id: user.id,
        email: user.email || "",
        fullName: (user.user_metadata?.full_name as string) || "",
        role,
        phone: (user.user_metadata?.phone as string) || "",
        city: (user.user_metadata?.city as string) || "",
      },
      memberships: [],
      activeOrganizationId: undefined,
    };
  }

  if (!status.localAuthAllowed) return null;
  const dev = await getDevSession();
  if (!dev) return null;
  const memberships = Array.isArray(dev.memberships) ? dev.memberships : [];
  const activeOrganizationId = memberships.some((m) => m.organizationId === dev.activeOrganizationId)
    ? dev.activeOrganizationId
    : memberships[0]?.organizationId;
  return {
    mode: "local",
    user: {
      id: dev.user.id,
      email: dev.user.email,
      fullName: dev.user.fullName,
      role: (dev.user.role as UserRole) || "owner",
      phone: dev.user.phone,
      city: dev.user.city,
    },
    memberships,
    activeOrganizationId,
  };
}

export async function requireAppSession(): Promise<AppSession> {
  const session = await getAppSession();
  if (!session) throw new Error("UNAUTHENTICATED");
  return session;
}
