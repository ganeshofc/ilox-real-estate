import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/config/env";

export function getServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.includes("your-service-role-key")) return null;
  return key;
}

export function isServiceRoleConfigured() {
  return !!getServiceRoleKey();
}

export function createSupabaseAdminClient() {
  const key = getServiceRoleKey();
  if (!key || !env.supabaseUrl) return null;
  return createClient(env.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
