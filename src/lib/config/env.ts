export const env = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  appName: process.env.NEXT_PUBLIC_APP_NAME || "Real Estate Availability Platform",
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME || "RealEstate Availability",
  defaultCity: process.env.NEXT_PUBLIC_DEFAULT_CITY || "Salem",
  defaultState: process.env.NEXT_PUBLIC_DEFAULT_STATE || "Tamil Nadu",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  liveAuthEnabled: process.env.REALESTATE_LIVE_AUTH_ENABLED === "true",
  liveDbEnabled: process.env.REALESTATE_LIVE_DB_ENABLED === "true",
  nodeEnv: process.env.NODE_ENV || "development",
  allowLocalDevAuth: process.env.REALESTATE_ALLOW_LOCAL_DEV_AUTH === "true",
  mapsProvider: process.env.NEXT_PUBLIC_MAPS_PROVIDER || "google",
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "",
  availabilityConfirmDays: Number(process.env.REALESTATE_AVAILABILITY_CONFIRM_DAYS || "7"),
  availabilityUnconfirmedDays: Number(process.env.REALESTATE_AVAILABILITY_UNCONFIRMED_DAYS || "10"),
  availabilityExpireDays: Number(process.env.REALESTATE_AVAILABILITY_EXPIRE_DAYS || "14"),
  storageBucketPropertyMedia: process.env.SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA || "property-media",
  mediaSignedUrlTtlSeconds: Number(process.env.REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS || "3600"),
} as const;

export function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseAnonKey &&
      !env.supabaseUrl.includes("your-project-ref") &&
      !env.supabaseAnonKey.includes("your-anon-key"),
  );
}

export function isLocalDevAuthAllowed() {
  return env.allowLocalDevAuth && env.nodeEnv !== "production";
}

export function liveIntegrationsStatus() {
  const configured = isSupabaseConfigured();
  const liveAuth = configured && env.liveAuthEnabled === true;
  const liveDb = configured && env.liveDbEnabled === true;
  return {
    supabaseConfigured: configured,
    liveAuth,
    liveDatabase: liveDb,
    localAuthAllowed: !liveAuth && isLocalDevAuthAllowed(),
    mode: liveAuth || liveDb ? "live" : isLocalDevAuthAllowed() ? "local-dev" : "unconfigured",
  };
}

export type InstagramIntegrationStatus = "pending_configuration" | "configured_not_connected" | "connected";

export function instagramIntegrationStatus(): { mode: InstagramIntegrationStatus; configured: boolean; message: string } {
  const configured = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET && process.env.INSTAGRAM_REDIRECT_URI);
  if (!configured) {
    return {
      mode: "pending_configuration",
      configured: false,
      message: "Meta/Instagram credentials are not configured. Connect flow is unavailable until configured.",
    };
  }
  return {
    mode: "configured_not_connected",
    configured: true,
    message: "Meta credentials are configured in env, but no Instagram account is connected in this environment yet.",
  };
}
