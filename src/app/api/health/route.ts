import { NextResponse } from "next/server";
import { liveIntegrationsStatus, isSupabaseConfigured, instagramIntegrationStatus } from "@/lib/config/env";
import { brandConfig } from "@/lib/domain/real-estate";

export async function GET() {
  const status = liveIntegrationsStatus();
  const ig = instagramIntegrationStatus();
  return NextResponse.json({
    ok: true,
    app: brandConfig.appName,
    brand: brandConfig.name,
    timestamp: new Date().toISOString(),
    integrations: {
      supabaseConfigured: status.supabaseConfigured,
      liveAuth: status.liveAuth,
      liveDatabase: status.liveDatabase,
      mode: status.mode,
      instagram: ig.mode,
    },
    notes: !isSupabaseConfigured()
      ? ["Supabase credentials pending. Running in local development mode with safe placeholders."]
      : [],
  });
}
