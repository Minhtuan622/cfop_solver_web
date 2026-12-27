import { manualSessionSchema, type ManualSession } from "./manualSession";
import { FLAG_BELOW } from "./flaggedMoves";

const PREFIX = "#s=";

// Keep the compact v1 integer-percent encoding without allowing rounding to
// turn an unreviewed move into an apparently confident one (or vice versa).
function confidencePercent(confidence: number): number {
  const rounded = Math.round(confidence * 100);
  const boundary = Math.ceil(FLAG_BELOW * 100);
  return confidence < FLAG_BELOW ? Math.min(rounded, boundary - 1) : Math.max(rounded, boundary);
}

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach(byte => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (text: string) => {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
};

/** Gói phiên (scramble, hướng cầm, mốc, các nước) vào phần `#` của URL. Không chứa video; nằm trong URL nên không gửi tới máy chủ. */
export function encodeShareHash(session: ManualSession): string {
  const compact = {
    v: 1,
    s: session.scramble,
    i: session.inspection,
    a: session.startMs,
    b: session.endMs,
    m: session.moves.map(item => [item.move, item.startMs, item.endMs, confidencePercent(item.confidence)]),
  };
  return PREFIX + toBase64Url(JSON.stringify(compact));
}

/** Đọc lại phiên từ `#s=…`; trả null nếu không phải link chia sẻ hoặc dữ liệu sai. */
export function decodeShareHash(hash: string): ManualSession | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const raw = JSON.parse(fromBase64Url(hash.slice(PREFIX.length))) as { v?: number; s?: unknown; i?: unknown; a?: unknown; b?: unknown; m?: unknown };
    if (raw.v !== 1 || !Array.isArray(raw.m)) return null;
    const parsed = manualSessionSchema.safeParse({
      scramble: raw.s,
      inspection: raw.i,
      startMs: raw.a,
      endMs: raw.b,
      moves: raw.m.map(entry => {
        const [move, startMs, endMs, confidence] = entry as [unknown, unknown, unknown, number];
        return { move, startMs, endMs, confidence: Number(confidence) / 100 };
      }),
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
