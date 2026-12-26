export function cacheControlForFile(filePath: string): string | undefined {
  const normalized = filePath.replace(/\\/g, "/");
  // Cubing resolves this stable worker URL at runtime; its imports change
  // with each build. It is not a content-hashed asset, despite its directory.
  if (/(^|\/)assets\/search-worker-entry\.js$/.test(normalized)) return "no-cache";
  if (/(^|\/)assets\//.test(normalized)) {
    return "public, max-age=31536000, immutable";
  }
  if (normalized.endsWith("index.html")) {
    return "no-cache";
  }
  return undefined;
}
