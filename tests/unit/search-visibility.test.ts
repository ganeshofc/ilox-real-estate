import { describe, it, expect } from "vitest";

// Mirrors the core search visibility rule used by data layer.
function isVisible(p: { isPublished: boolean; status: string; expiresAt?: string | null }) {
  if (!p.isPublished) return false;
  if (p.status !== "available") return false;
  if (p.expiresAt && new Date(p.expiresAt).getTime() < Date.now()) return false;
  return true;
}

describe("search visibility contract", () => {
  it("includes only available published non-expired", () => {
    const rows = [
      { isPublished: true, status: "available", expiresAt: new Date(Date.now()+86400000).toISOString() },
      { isPublished: true, status: "sold", expiresAt: null },
      { isPublished: false, status: "available", expiresAt: null },
      { isPublished: true, status: "available", expiresAt: new Date(Date.now()-86400000).toISOString() },
    ];
    expect(rows.filter(isVisible)).toHaveLength(1);
  });
});
