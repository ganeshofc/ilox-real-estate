import { describe, it, expect } from "vitest";
import { canStatusBePubliclyAvailable } from "@/lib/domain/real-estate";

describe("public availability visibility rules", () => {
  it("allows only published available non-expired", () => {
    expect(canStatusBePubliclyAvailable({ status: "available", isPublished: true, expiresAt: new Date(Date.now()+86400000).toISOString() })).toBe(true);
    expect(canStatusBePubliclyAvailable({ status: "available", isPublished: true, expiresAt: null })).toBe(true);
  });
  it("blocks sold/expired/unpublished", () => {
    expect(canStatusBePubliclyAvailable({ status: "sold", isPublished: true, expiresAt: null })).toBe(false);
    expect(canStatusBePubliclyAvailable({ status: "available", isPublished: false, expiresAt: null })).toBe(false);
    expect(canStatusBePubliclyAvailable({ status: "available", isPublished: true, expiresAt: new Date(Date.now()-86400000).toISOString() })).toBe(false);
  });
});
