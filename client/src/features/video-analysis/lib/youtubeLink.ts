const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"]);

/** Lấy mã video 11 ký tự từ link YouTube (watch, youtu.be, shorts, embed, live) hoặc từ chính mã đó; không hợp lệ thì null. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!HOSTS.has(url.hostname.toLowerCase())) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  let candidate: string | undefined;
  if (url.hostname.toLowerCase() === "youtu.be") candidate = parts[0];
  else if (parts[0] === "watch") candidate = url.searchParams.get("v") ?? undefined;
  else if (["shorts", "embed", "live", "v"].includes(parts[0])) candidate = parts[1];
  return candidate && ID.test(candidate) ? candidate : null;
}
