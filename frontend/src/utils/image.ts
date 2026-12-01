export function optimizeCoverUrl(
  url: string | undefined,
  width: number,
): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("images.unsplash.com")) {
      parsed.searchParams.set("w", String(width));
      parsed.searchParams.set("q", "75");
      parsed.searchParams.set("auto", "format");
      parsed.searchParams.set("fit", "crop");
      return parsed.toString();
    }
  } catch {}
  return url;
}

export function buildCoverSrcSet(
  url: string | undefined,
  widths: readonly number[] = [480, 760],
): string | undefined {
  if (!url || !url.includes("images.unsplash.com")) return undefined;
  return widths.map((w) => `${optimizeCoverUrl(url, w)} ${w}w`).join(", ");
}
