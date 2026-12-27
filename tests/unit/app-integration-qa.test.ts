import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/session", () => ({ getAppSession: vi.fn() }));

import { getAppSession } from "@/lib/auth/session";
import { getDevStore, resetDevStore } from "@/lib/auth/dev-session";
import { sanitizeSearchTerm } from "@/lib/utils";
import { canStatusBePubliclyAvailable } from "@/lib/domain/real-estate";
import { createLeadAction } from "@/app/actions/property";
import { addPropertyMediaUrlAction, deletePropertyMediaAction } from "@/app/actions/media";
import { listPropertyLeads } from "@/lib/data/leads";
import { GET as cronGet, POST as cronPost } from "@/app/api/jobs/availability-expiry/route";
import { GET as authCallback } from "@/app/auth/callback/route";

const mockSession = vi.mocked(getAppSession);

function sessionFor(id: string, role = "owner") {
  return {
    mode: "local" as const,
    user: { id, email: `${id}@demo.local`, fullName: id, role: role as never },
    memberships: [],
    activeOrganizationId: undefined,
  };
}

function leadForm(propertyId: string, phone = "9876543210") {
  const fd = new FormData();
  fd.set("propertyId", propertyId);
  fd.set("customerName", "Test Buyer");
  fd.set("customerPhone", phone);
  fd.set("customerEmail", "");
  fd.set("message", "Interested");
  return fd;
}

beforeEach(() => {
  resetDevStore();
  mockSession.mockReset();
  mockSession.mockResolvedValue(null);
});

afterEach(() => {
  delete process.env.CRON_SECRET;
  vi.useRealTimers();
});

describe("availability-expiry cron auth", () => {
  it("rejects unauthenticated GET and POST (fail-closed when secret unset)", async () => {
    delete process.env.CRON_SECRET;
    expect((await cronGet(new Request("http://x/api/jobs/availability-expiry"))).status).toBe(401);
    expect(
      (await cronPost(new Request("http://x/api/jobs/availability-expiry", { method: "POST", headers: { "x-cron-secret": "anything" } }))).status,
    ).toBe(401);
  });

  it("accepts Vercel Cron style GET with Bearer secret and rejects wrong secret", async () => {
    process.env.CRON_SECRET = "dummy-local-test-secret";
    const ok = await cronGet(
      new Request("http://x/api/jobs/availability-expiry", { headers: { authorization: "Bearer dummy-local-test-secret" } }),
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.ok).toBe(true);
    expect(body.mode).toBe("local-dev");

    const wrong = await cronPost(
      new Request("http://x/api/jobs/availability-expiry", { method: "POST", headers: { "x-cron-secret": "wrong-secret-value" } }),
    );
    expect(wrong.status).toBe(401);
  });
});

describe("auth callback redirect", () => {
  it("rejects protocol-relative and absolute next values", async () => {
    for (const next of ["//evil.example/phish", "https://evil.example", "/\\evil.example"]) {
      const res = await authCallback(new Request(`http://app.example/auth/callback?next=${encodeURIComponent(next)}`));
      const location = res.headers.get("location") || "";
      expect(location).toBe("http://app.example/dashboard");
    }
  });

  it("allows same-site paths", async () => {
    const res = await authCallback(new Request("http://app.example/auth/callback?next=/search"));
    expect(res.headers.get("location")).toBe("http://app.example/search");
  });
});

describe("public lead eligibility (local mode parity with live guard)", () => {
  it("accepts a lead for a published available property", async () => {
    const result = await createLeadAction(null, leadForm("prop-1"));
    expect(result?.success).toBeTruthy();
    expect(getDevStore().leads).toHaveLength(1);
    expect(getDevStore().leads[0].ownerId).toBe("dev-owner-1");
  });

  it("rejects leads for sold, unpublished and expired properties", async () => {
    const store = getDevStore();
    store.properties[0].status = "sold";
    expect((await createLeadAction(null, leadForm("prop-1", "9000000001")))?.error).toBeTruthy();

    resetDevStore();
    getDevStore().properties[0].isPublished = false;
    expect((await createLeadAction(null, leadForm("prop-1", "9000000002")))?.error).toBeTruthy();

    resetDevStore();
    getDevStore().properties[0].expiresAt = new Date(Date.now() - 1000).toISOString();
    expect((await createLeadAction(null, leadForm("prop-1", "9000000003")))?.error).toBeTruthy();
    expect(getDevStore().leads).toHaveLength(0);
  });
});

describe("media actions tenant boundary (local mode)", () => {
  it("rejects unknown media kinds instead of casting form input", async () => {
    mockSession.mockResolvedValue(sessionFor("dev-owner-1"));
    const fd = new FormData();
    fd.set("propertyId", "prop-1");
    fd.set("url", "https://example.com/reel");
    fd.set("kind", "instagram_reel");
    const result = await addPropertyMediaUrlAction(null, fd);
    expect(result?.error).toBeTruthy();
    expect(getDevStore().properties[0].media).toHaveLength(1);
  });

  it("blocks a non-owner from deleting another owner's media, allows the owner", async () => {
    mockSession.mockResolvedValue(sessionFor("someone-else"));
    const denied = await deletePropertyMediaAction("prop-1", "m1");
    expect(denied?.error).toBeTruthy();
    expect(getDevStore().properties[0].media).toHaveLength(1);

    mockSession.mockResolvedValue(sessionFor("dev-owner-1"));
    const allowed = await deletePropertyMediaAction("prop-1", "m1");
    expect(allowed?.success).toBeTruthy();
    expect(getDevStore().properties[0].media).toHaveLength(0);
  });
});

describe("local leads tenant isolation", () => {
  it("does not return another owner's leads", async () => {
    getDevStore().leads.push({
      id: "lead-1", propertyId: "prop-1", ownerId: "dev-owner-1",
      customerName: "Buyer", customerPhone: "9876543210", source: "website",
      status: "new", createdAt: new Date().toISOString(),
    });
    mockSession.mockResolvedValue(sessionFor("someone-else"));
    expect(await listPropertyLeads("prop-1")).toHaveLength(0);
    mockSession.mockResolvedValue(sessionFor("dev-owner-1"));
    expect(await listPropertyLeads("prop-1")).toHaveLength(1);
  });
});

describe("search term sanitization", () => {
  it("strips PostgREST or() structure and LIKE wildcards", () => {
    expect(sanitizeSearchTerm("salem,status.eq.sold")).toBe("salem status.eq.sold");
    expect(sanitizeSearchTerm("a(b)%_c*d")).toBe("a b c d");
    expect(sanitizeSearchTerm("Fairlands Salem")).toBe("Fairlands Salem");
  });
});

describe("public visibility expiry boundary", () => {
  it("hides a property at its exact expiry instant (matches DB gt filter)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T00:00:00.000Z"));
    expect(
      canStatusBePubliclyAvailable({ status: "available", isPublished: true, expiresAt: "2026-12-27T00:00:00.000Z" }),
    ).toBe(false);
    expect(
      canStatusBePubliclyAvailable({ status: "available", isPublished: true, expiresAt: "2026-12-27T00:00:01.000Z" }),
    ).toBe(true);
  });
});
