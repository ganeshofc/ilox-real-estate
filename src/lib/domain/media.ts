export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export function validateMediaFile(file: { size: number; type: string; name: string }, kind: "image" | "video") {
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  const ext = name.split(".").pop() || "";
  if (kind === "image") {
    const okType = (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
    const okExt = ["jpg", "jpeg", "png", "webp", "avif"].includes(ext);
    if (!okType || !okExt) return { ok: false as const, error: "Image must be JPG, PNG, WEBP, or AVIF." };
    if (file.size > MAX_IMAGE_BYTES) return { ok: false as const, error: "Image exceeds 10MB limit." };
  } else {
    const okType = (ALLOWED_VIDEO_TYPES as readonly string[]).includes(type);
    const okExt = ["mp4", "webm", "mov"].includes(ext);
    if (!okType || !okExt) return { ok: false as const, error: "Video must be MP4, WEBM, or MOV." };
    if (file.size > MAX_VIDEO_BYTES) return { ok: false as const, error: "Video exceeds 100MB limit." };
  }
  return { ok: true as const };
}
