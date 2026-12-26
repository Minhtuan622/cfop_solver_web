import { readStoredValue, removeStoredValue, writeStoredValue } from "./browserStorage";

export const ACCOUNT_OWNER_KEY = "cfop-account-owner-v1";

const STUDIES = ["4x4parity", "5x5l2e", "bld", "cfop", "fto-2-look-l3t", "fto-l3t", "last-layer", "pyraminx", "roux", "skewb", "sq1", "twobytwo"];

/** Dữ liệu cá nhân đi theo tài khoản. Thêm khoá mới được đồng bộ thì thêm vào đây. */
export const ACCOUNT_DATA_KEYS = [
  "cfop-solve-history-v1",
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
  if (value === null) return;
  removeStoredValue(from);
  if (!writeStoredValue(to, value)) writeStoredValue(from, value);
}

/**
 * Máy đang giữ dữ liệu của tài khoản khác thì cất riêng (không xoá) và lấy lại phần của tài khoản đang đăng nhập,
 * để lượt giải của người này không bị gộp vào tài khoản người kia. Dữ liệu chưa thuộc tài khoản nào thì nhận luôn.
 * Trả về true khi đã đổi dữ liệu: trang cần tải lại.
 */
export function adoptAccountData(accountId: number): boolean {
  const owner = Number(readStoredValue(ACCOUNT_OWNER_KEY) ?? 0);
  if (owner === accountId) return false;
  if (owner) {
    for (const key of [...ACCOUNT_DATA_KEYS, ...KEY_PREFIXES.flatMap(storedKeys)]) move(key, stashKey(owner, key));
    const prefix = stashKey(accountId, "");
    for (const key of storedKeys(prefix)) move(key, key.slice(prefix.length));
  }
  writeStoredValue(ACCOUNT_OWNER_KEY, String(accountId));
  return Boolean(owner);
}
