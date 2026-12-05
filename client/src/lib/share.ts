export type ShareOutcome = "shared" | "copied" | "failed";

export function canNativeShare(data: ShareData): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && (navigator.canShare?.(data) ?? true);
}

/** Opens the system share sheet when there is one, otherwise copies the link. A dismissed sheet is not a failure. */
export async function shareOrCopy(data: ShareData & { url: string }): Promise<ShareOutcome> {
  if (canNativeShare(data)) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    return "copied";
  } catch {
    return "failed";
  }
}
