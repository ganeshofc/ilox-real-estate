import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { liveIntegrationsStatus } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDevStore } from "@/lib/auth/dev-session";

function isAuthorized(request: Request): boolean {
  // Read the secret directly here (server-only route) so it never enters the
  // shared env object that client components can import.
  const expected = process.env.CRON_SECRET || "";
  // Support both the custom header and Vercel Cron's default Authorization header.
  const authorization = request.headers.get("authorization") || "";
  const bearer = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const secret = request.headers.get("x-cron-secret") || bearer;
  if (!expected || !secret) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handleExpiry(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const status = liveIntegrationsStatus();
  const now = new Date().toISOString();

  if (status.liveDatabase) {
    const admin = createSupabaseAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "Supabase service role not configured" }, { status: 500 });
    // Idempotent: only rows still available and expired.
    const { data: expired, error: findErr } = await admin
      .from("properties")
      .select("id,status,owner_profile_id,expires_at")
      .eq("status", "available")
      .lt("expires_at", now)
      .limit(500);
    if (findErr) return NextResponse.json({ ok: false, error: findErr.message }, { status: 500 });
    let updated = 0;
    for (const row of expired || []) {
      const { error: upErr } = await admin
        .from("properties")
        .update({ status: "expired", next_confirmation_due_at: null, updated_at: now })
        .eq("id", row.id)
        .eq("status", "available")
        .lt("expires_at", now);
      if (upErr) continue;
      // DB trigger records status history on status change. Audit log is service-role only.
      await admin.from("audit_logs").insert({
        actor_profile_id: null,
        action: "property.auto_expired",
        entity_type: "property",
        entity_id: row.id,
        old_data: { status: "available" },
        new_data: { status: "expired" },
        details: { previousStatus: "available", reason: "scheduled_expiry" },
      });
      updated++;
    }
    return NextResponse.json({ ok: true, mode: "live", checkedAt: now, expiredCount: updated });
  }

  // Local dev mode: mutate in-memory store (best-effort; ephemeral).
  const store = getDevStore();
  let expiredCount = 0;
  for (const p of store.properties) {
    if (p.status === "available" && p.expiresAt && new Date(p.expiresAt).getTime() < Date.now()) {
      const old = p.status;
      p.status = "expired";
      p.updatedAt = now;
      store.statusHistory.push({ id: `hist-${Math.random().toString(36).slice(2,10)}`, propertyId: p.id, oldStatus: old, newStatus: "expired", changedBy: "system", note: "Auto-expired by scheduled availability check", createdAt: now });
      expiredCount++;
    }
  }
  return NextResponse.json({ ok: true, mode: "local-dev", checkedAt: now, expiredCount, note: "Local mode is ephemeral; use live DB cron in production." });
}

// Vercel Cron invokes scheduled jobs with GET; POST is kept for manual runs.
export async function GET(request: Request) {
  return handleExpiry(request);
}

export async function POST(request: Request) {
  return handleExpiry(request);
}
