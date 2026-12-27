import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | Date | null) {
  if (!value) return "-";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatINR(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "Price on request";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

/**
 * Strip characters that have structural meaning in a PostgREST `or()` filter
 * or in a LIKE/ILIKE pattern, so user search text cannot alter the filter
 * structure (e.g. inject extra conditions via commas/parentheses) or act as
 * wildcards. Applied to every free-text search term before interpolation.
 */
export function sanitizeSearchTerm(input: string): string {
  return input.replace(/[,()*%"'\\_]/g, " ").replace(/\s+/g, " ").trim();
}

export function absoluteUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
