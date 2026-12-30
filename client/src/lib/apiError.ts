import { serverMessageKeys } from "@shared/serverMessages";
import type { Translate } from "@/lib/i18n";
import { isOffline } from "@/lib/online";

function httpStatus(error: unknown): number | undefined {
  const status = (error as { data?: { httpStatus?: unknown } } | null)?.data?.httpStatus;
  return typeof status === "number" ? status : undefined;
}

export function trpcCode(error: unknown): string | undefined {
  const code = (error as { data?: { code?: unknown } } | null)?.data?.code;
  return typeof code === "string" ? code : undefined;
}

/** Máy chủ trả lời rõ là không cho xem hay không còn nữa, khác với mạng rớt hoặc máy chủ đang trục trặc. */
function refused(error: unknown): boolean {
  const status = httpStatus(error);
  return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
}

type Loaded = { data?: unknown; error: unknown; isError: boolean };

/**
 * Chỉ thay nội dung bằng lời báo lỗi khi chưa tải được gì, hoặc khi máy chủ không cho xem nữa. Mạng chập chờn lúc
 * làm mới hay tải thêm thì giữ thứ đang đọc.
 */
export const mustHide = (query: Loaded) => query.isError && (query.data === undefined || refused(query.error));

/** Đang hiện dữ liệu cũ vì lần làm mới gần nhất hỏng. */
export const isStale = (query: Loaded) => query.isError && !mustHide(query);

function validationMessage(message: string): string | null {
  try {
    const payload: unknown = JSON.parse(message);
    const issues = Array.isArray(payload) ? payload : [];
    const first = issues.find(
      (issue): issue is { message?: unknown } =>
        typeof issue === "object" && issue !== null,
    );
    const wording = first?.message;
    return typeof wording === "string" && wording.trim() ? wording : null;
  } catch {
    return null;
  }
}

export function translateServerText(text: string, t: Translate): string | null {
  const exact = serverMessageKeys[text];
  if (exact) return t(exact);
  let prefix = "";
  let key = "";
  for (const [known, knownKey] of Object.entries(serverMessageKeys)) {
    if (text.startsWith(known) && known.length > prefix.length) {
      prefix = known;
      key = knownKey;
    }
  }
  if (!key) return null;
  const tail = text.slice(prefix.length).trim();
  if (!tail) return t(key);
  return `${t(key)} ${translateServerText(tail, t) ?? tail}`;
}

export function errorMessage(error: unknown, t: Translate, known?: Record<string, string>) {
  if (!(error instanceof Error)) return t("common.error.unknown");
  const status = httpStatus(error);
  if (status !== undefined && status >= 500) return t("common.error.server");
  const code = trpcCode(error);
  // Máy chủ chưa hề trả lời và máy đang mất mạng: nói thẳng là mất mạng.
  if (status === undefined && !code && isOffline()) return t("common.error.offline");
  if (code && known?.[code]) return t(known[code]);
  const validation = validationMessage(error.message);
  const wording = translateServerText(validation ?? error.message, t);
  return wording ?? t("common.error.unknown");
}
