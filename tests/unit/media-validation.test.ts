import { describe, it, expect } from "vitest";
import { validateMediaFile } from "@/lib/domain/media";

describe("media validation", () => {
  it("accepts valid image", () => {
    expect(validateMediaFile({ name: "a.jpg", type: "image/jpeg", size: 1024 }, "image").ok).toBe(true);
  });
  it("rejects bad image type", () => {
    expect(validateMediaFile({ name: "a.gif", type: "image/gif", size: 1024 }, "image").ok).toBe(false);
  });
  it("rejects oversized video", () => {
    expect(validateMediaFile({ name: "a.mp4", type: "video/mp4", size: 200 * 1024 * 1024 }, "video").ok).toBe(false);
  });
});
