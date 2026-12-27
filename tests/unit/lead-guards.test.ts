import { describe, it, expect } from "vitest";

// Mirrors server-side lead eligibility guard used before DB insert.
function canAcceptLead(property: { isPublished: boolean; status: string; expiresAt?: string | null; ownerId: string; organizationId?: string | null }, payload: { propertyId: string; ownerId: string; organizationId?: string | null; status: string }) {
  if (!property.isPublished || property.status !== "available") return false;
  if (property.expiresAt && new Date(property.expiresAt).getTime() < Date.now()) return false;
  if (payload.ownerId !== property.ownerId) return false;
  if ((payload.organizationId ?? null) !== (property.organizationId ?? null)) return false;
  if (payload.status !== "new") return false;
  return true;
}

describe("lead spoofing guards", () => {
  const prop = { isPublished: true, status: "available", expiresAt: new Date(Date.now()+86400000).toISOString(), ownerId: "owner1", organizationId: "org1" };
  it("accepts valid lead for available property with matching owner/org", () => {
    expect(canAcceptLead(prop as any, { propertyId: "p1", ownerId: "owner1", organizationId: "org1", status: "new" })).toBe(true);
  });
  it("rejects mismatched owner/org or forged status", () => {
    expect(canAcceptLead(prop as any, { propertyId: "p1", ownerId: "wrong", organizationId: "org1", status: "new" })).toBe(false);
    expect(canAcceptLead(prop as any, { propertyId: "p1", ownerId: "owner1", organizationId: "wrong", status: "new" })).toBe(false);
    expect(canAcceptLead(prop as any, { propertyId: "p1", ownerId: "owner1", organizationId: "org1", status: "contacted" })).toBe(false);
  });
  it("rejects unavailable/expired property", () => {
    expect(canAcceptLead({ ...prop, status: "sold" } as any, { propertyId: "p1", ownerId: "owner1", organizationId: "org1", status: "new" })).toBe(false);
    expect(canAcceptLead({ ...prop, expiresAt: new Date(Date.now()-1000).toISOString() } as any, { propertyId: "p1", ownerId: "owner1", organizationId: "org1", status: "new" })).toBe(false);
  });
});
