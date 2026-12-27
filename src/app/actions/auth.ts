"use server";

import { redirect } from "next/navigation";
import { loginSchema, signupSchema, resetPasswordSchema } from "@/lib/validators";
import { liveIntegrationsStatus } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDevStore, setDevSession, clearDevSession } from "@/lib/auth/dev-session";
import type { UserRole } from "@/lib/rbac/permissions";

export type AuthActionState = { error?: Record<string, string[]>; success?: string } | null;

function devUserId(email: string) {
  return "user-" + Buffer.from(email).toString("hex").slice(0, 10);
}

function ensureLocalDevAllowed(): { ok: true } | { ok: false; error: AuthActionState } {
  const status = liveIntegrationsStatus();
  if (status.liveAuth) return { ok: true };
  if (!status.localAuthAllowed) {
    return { ok: false, error: { error: { _form: ["Authentication is not configured for this environment."] } } };
  }
  return { ok: true };
}

export async function signInAction(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const gate = ensureLocalDevAllowed();
  if (!gate.ok) return gate.error;
  const status = liveIntegrationsStatus();
  if (status.liveAuth) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: { _form: ["Supabase client unavailable."] } };
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return { error: { _form: [error.message] } };
    redirect("/dashboard");
  }
  const store = getDevStore();
  let user = store.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!user) {
    user = { id: devUserId(parsed.data.email), email: parsed.data.email, fullName: parsed.data.email.split("@")[0], role: "owner" as UserRole, city: "Salem" };
    store.users.push(user);
  }
  const memberships = store.memberships
    .filter((m) => m.userId === user!.id && m.status === "active")
    .map((m) => {
      const o = store.organizations.find((x) => x.id === m.organizationId);
      return { organizationId: m.organizationId, organizationName: o?.name || "Organization", slug: o?.slug || "", role: m.role };
    });
  await setDevSession({ user, memberships, activeOrganizationId: memberships[0]?.organizationId });
  redirect("/dashboard");
}

export async function signUpAction(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    city: formData.get("city"),
    password: formData.get("password"),
    terms: formData.get("terms"),
  });
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const gate = ensureLocalDevAllowed();
  if (!gate.ok) return gate.error;
  const status = liveIntegrationsStatus();
  if (status.liveAuth) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: { _form: ["Supabase client unavailable."] } };
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.fullName,
          phone: parsed.data.phone,
          city: parsed.data.city,
          terms_accepted: true,
        },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/callback`,
      },
    });
    if (error) return { error: { _form: [error.message] } };
    redirect("/login?message=Check+your+email+to+verify+your+account");
  }
  const store = getDevStore();
  const exists = store.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (exists) return { error: { _form: ["Account already exists in local dev mode. Please sign in."] } };
  const user = { id: devUserId(parsed.data.email), email: parsed.data.email, fullName: parsed.data.fullName, role: "customer" as UserRole, phone: parsed.data.phone, city: parsed.data.city };
  store.users.push(user);
  await setDevSession({ user, memberships: [], activeOrganizationId: undefined });
  redirect("/dashboard");
}

export async function resetPasswordAction(_prev: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const status = liveIntegrationsStatus();
  if (status.liveAuth) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: { _form: ["Supabase client unavailable."] } };
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/callback?next=/reset-password`,
    });
    if (error) return { error: { _form: [error.message] } };
    return { success: "Password reset email sent (if the account exists)." };
  }
  if (!status.localAuthAllowed) {
    return { error: { _form: ["Authentication is not configured for this environment."] } };
  }
  return { success: "Local dev mode: password reset email flow is pending Supabase configuration. No email was sent." };
}

export async function signOutAction() {
  const status = liveIntegrationsStatus();
  if (status.liveAuth) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  }
  await clearDevSession();
  redirect("/login");
}
