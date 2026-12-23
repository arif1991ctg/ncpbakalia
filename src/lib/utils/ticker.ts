/** Normalize ticker link URLs so encoded/decoded paths and trailing slashes match. */
export function normalizeTickerLink(url: string | null | undefined): string {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return "";
  try {
    return decodeURIComponent(trimmed).replace(/\/+$/, "") || "/";
  } catch {
    return trimmed.replace(/\/+$/, "") || "/";
  }
}
