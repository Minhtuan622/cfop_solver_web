import { readStoredValue, removeStoredValue, writeStoredValue } from "./browserStorage";

export const ACCOUNT_OWNER_KEY = "cfop-account-owner-v1";
/** Same-tab consumers must refresh immediately on a real owner change.
 * Storage events only notify other tabs; this is not a cloud sync event. */
export const ACCOUNT_DATA_OWNER_CHANGED_EVENT = "cfop-account-data-owner-changed";
const signalOwnerChanged = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ACCOUNT_DATA_OWNER_CHANGED_EVENT));
};
const HISTORY_KEY = "cfop-solve-history-v1";

const STUDIES = ["4x4parity", "5x5l2e", "bld", "cfop", "fto-2-look-l3t", "fto-l3t", "last-layer", "pyraminx", "roux", "skewb", "sq1", "twobytwo"];

/** Dữ liệu cá nhân đi theo tài khoản. Thêm khoá mới được đồng bộ thì thêm vào đây. */
export const ACCOUNT_DATA_KEYS = [
  HISTORY_KEY,
  "cfop-solve-sessions-v1",
  "cfop-cubes-v1",
  "cfop-relay-results-v1",
  "cfop-account-cloud-state-change-v1",
  "cfop-layout-v1",
  "cfop-ui-style",
  "cfop-custom-algorithms-v1",
  "cfop-bld-profile-v1",
  "cfop-bld-learning-path-v1",
  "cfop-review-days-v1",
  "cfop-learn-progress-v1",
  "cfop-mascot-wardrobe-v1",
  "cfop-study-lane-progress-v1",
  ...STUDIES.flatMap(name => [`cfop-${name}-study-v1`, `cfop-studio-mastered-${name}-v1`]),
];

/** Khoá có đuôi theo từng lane luyện. */
const KEY_PREFIXES = ["cfop-focus-set:", "cfop-active-cube-"];

// Owner-scoped coaching data stays local and is never moved or uploaded.
// It still counts as sensitive data if the first account claim cannot be saved.
const GUEST_OWNER_SCOPED_KEYS = [
  "cfop-coach-drill-v1:guest",
  "cfop-coach-cross-v1:guest",
  "cfop-coach-cross-cycle-v1:guest",
];

const stashKey = (accountId: number, key: string) => `cfop-stash:${accountId}:${key}`;

function storedKeys(prefix: string) {
  try {
    return Object.keys(window.localStorage).filter(key => key.startsWith(prefix));
  } catch {
    return [];
  }
}

/** Gỡ khỏi chỗ cũ trước rồi mới ghi chỗ mới, để không cần thêm dung lượng khi bộ nhớ gần đầy. */
function move(from: string, to: string) {
  const value = readStoredValue(from);
  if (value === null) return true;
  removeStoredValue(from);
  if (writeStoredValue(to, value)) return true;
  writeStoredValue(from, value);
  return false;
}

/** Chuyển tất cả hoặc không chuyển gì: một khoá ghi không được thì trả mọi khoá về chỗ cũ. */
function swapOwner(owner: number, accountId: number) {
  const done: [string, string][] = [];
  const attempt = (from: string, to: string) => {
    if (!move(from, to)) return false;
    done.push([from, to]);
    return true;
  };
  const outgoing = [...ACCOUNT_DATA_KEYS, ...KEY_PREFIXES.flatMap(storedKeys)];
  const prefix = stashKey(accountId, "");
  const moved =
    outgoing.every(key => attempt(key, stashKey(owner, key))) &&
    storedKeys(prefix).every(key => attempt(key, key.slice(prefix.length))) &&
    writeStoredValue(ACCOUNT_OWNER_KEY, String(accountId));
  if (!moved) for (const [from, to] of done.reverse()) move(to, from);
  return moved;
}

/**
 * Bỏ các trường rỗng trong lịch sử (đọc lại tự điền), để lấy chỗ cho tên khoá dài hơn lúc cất riêng.
 * Không mất dữ liệu nào.
 */
function shrinkHistory() {
  const raw = readStoredValue(HISTORY_KEY);
  if (raw === null) return;
  try {
    const smaller = JSON.stringify(JSON.parse(raw), (key, value) =>
      (key === "note" && value === "") || ((key === "tags" || key === "phaseSplits") && Array.isArray(value) && !value.length)
        ? undefined
        : value,
    );
    if (smaller.length < raw.length) writeStoredValue(HISTORY_KEY, smaller);
  } catch {
    // Lịch sử hỏng thì để nguyên.
  }
}

let blocked = false;
const listeners = new Set<() => void>();
function setBlocked(next: boolean) {
  if (blocked === next) return;
  blocked = next;
  listeners.forEach(listener => listener());
}
export const isAccountSwitchBlocked = () => blocked;
export function subscribeAccountSwitch(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Dữ liệu đang dùng trên máy đã thuộc tài khoản này chưa. */
export const ownsLocalData = (accountId: number) => Number(readStoredValue(ACCOUNT_OWNER_KEY) ?? 0) === accountId;

/**
 * Máy đang giữ dữ liệu của tài khoản khác thì cất riêng (không xoá) và lấy lại phần của tài khoản đang đăng nhập,
 * để lượt giải của người này không bị gộp vào tài khoản người kia. Dữ liệu chưa thuộc tài khoản nào thì nhận luôn.
 * "switched": đã đổi dữ liệu, trang cần tải lại. "blocked": bộ nhớ đầy nên chưa cất được, chủ cũ giữ nguyên;
 * trang không được hiện hay đồng bộ dữ liệu đó cho tài khoản này.
 */
export function adoptAccountData(accountId: number): "kept" | "switched" | "blocked" {
  const owner = Number(readStoredValue(ACCOUNT_OWNER_KEY) ?? 0);
  if (owner === accountId) {
    setBlocked(false);
    return "kept";
  }
  if (!owner) {
    // Chưa ai sở hữu: phải ghi được tên chủ, không thì người đăng nhập sau sẽ nhận nhầm.
    let claimed = writeStoredValue(ACCOUNT_OWNER_KEY, String(accountId));
    if (!claimed) {
      shrinkHistory();
      claimed = writeStoredValue(ACCOUNT_OWNER_KEY, String(accountId));
    }
    // Máy chưa có dữ liệu cá nhân nào thì không có gì để che: không chặn (và vẫn chưa đồng bộ).
    const hasData = [...ACCOUNT_DATA_KEYS, ...GUEST_OWNER_SCOPED_KEYS].some(key => readStoredValue(key) !== null);
    setBlocked(!claimed && hasData);
    if (claimed) signalOwnerChanged();
    return claimed || !hasData ? "kept" : "blocked";
  }
  let moved = swapOwner(owner, accountId);
  if (!moved) {
    shrinkHistory();
    moved = swapOwner(owner, accountId);
  }
  setBlocked(!moved);
  if (moved) signalOwnerChanged();
  return moved ? "switched" : "blocked";
}
