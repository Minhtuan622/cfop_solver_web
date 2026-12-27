// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_DATA_OWNER_CHANGED_EVENT, ACCOUNT_DATA_KEYS, ACCOUNT_OWNER_KEY, adoptAccountData, isAccountSwitchBlocked, ownsLocalData } from "./accountData";

const HISTORY = "cfop-solve-history-v1";
const FOCUS = "cfop-focus-set:oll";

describe("adoptAccountData", () => {
  beforeEach(() => localStorage.clear());

  it("nhận dữ liệu chưa thuộc tài khoản nào", () => {
    localStorage.setItem(HISTORY, "khách");
    expect(adoptAccountData(1)).toBe("kept");
    expect(localStorage.getItem(HISTORY)).toBe("khách");
  });

  it("cất dữ liệu của tài khoản trước, không trộn sang tài khoản sau, và trả lại khi quay về", () => {
    adoptAccountData(1);
    localStorage.setItem(HISTORY, "của A");
    localStorage.setItem(FOCUS, "bộ của A");
    localStorage.setItem("cfop-theme", "dark");

    expect(adoptAccountData(2)).toBe("switched");
    expect(localStorage.getItem(HISTORY)).toBeNull();
    expect(localStorage.getItem(FOCUS)).toBeNull();
    expect(localStorage.getItem("cfop-theme")).toBe("dark");
    localStorage.setItem(HISTORY, "của B");

    expect(adoptAccountData(1)).toBe("switched");
    expect(localStorage.getItem(HISTORY)).toBe("của A");
    expect(localStorage.getItem(FOCUS)).toBe("bộ của A");
    adoptAccountData(2);
    expect(localStorage.getItem(HISTORY)).toBe("của B");
  });
});

/** localStorage có trần dung lượng (tính theo ký tự khoá + giá trị), để thử lúc bộ nhớ đầy. */
function limitStorage(spare: number) {
  const size = () => Object.keys(localStorage).reduce((sum, key) => sum + key.length + localStorage.getItem(key)!.length, 0);
  const quota = size() + spare;
  const original = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
    const current = this.getItem(key);
    const next = size() - (current === null ? 0 : key.length + current.length) + key.length + value.length;
    if (next > quota) throw new DOMException("full", "QuotaExceededError");
    original.call(this, key, value);
  });
}

describe("A01: chuyển tài khoản khi bộ nhớ đầy", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("không cất được thì giữ nguyên chủ cũ và dữ liệu, báo chặn", () => {
    adoptAccountData(1);
    localStorage.setItem(HISTORY, "của A".repeat(20));
    localStorage.setItem(FOCUS, "bộ của A");
    limitStorage(0);

    expect(adoptAccountData(2)).toBe("blocked");
    expect(isAccountSwitchBlocked()).toBe(true);
    expect(ownsLocalData(2)).toBe(false);
    expect(ownsLocalData(1)).toBe(true);
    expect(localStorage.getItem(HISTORY)).toBe("của A".repeat(20));
    expect(localStorage.getItem(FOCUS)).toBe("bộ của A");
    expect(adoptAccountData(1)).toBe("kept");
    expect(isAccountSwitchBlocked()).toBe(false);
  });

  it("lịch sử còn trường rỗng thì thu gọn để lấy chỗ rồi chuyển được", () => {
    adoptAccountData(1);
    const entry = (id: number) => ({ id: String(id), elapsedMs: 1000, note: "", tags: [], phaseSplits: [] });
    localStorage.setItem(HISTORY, JSON.stringify(Array.from({ length: 20 }, (_, id) => entry(id))));
    limitStorage(0);

    expect(adoptAccountData(2)).toBe("switched");
    expect(localStorage.getItem(HISTORY)).toBeNull();
    expect(JSON.parse(localStorage.getItem("cfop-stash:1:cfop-solve-history-v1")!)).toHaveLength(20);
  });
});


describe("owner change signal and local-only coaching isolation", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("blocks a failed initial claim when only guest coaching data exists, then signals successful claim without moving it", () => {
    const guest = "cfop-coach-cross-v1:guest";
    const value = '[{"id":"local-only","createdAt":1800000000000,"elapsedMs":1000,"outcome":"correct"}]';
    localStorage.setItem(guest, value);
    const changed = vi.fn();
    window.addEventListener(ACCOUNT_DATA_OWNER_CHANGED_EVENT, changed);
    try {
      const original = Storage.prototype.setItem;
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(function(this: Storage, key: string, item: string) {
        if (key === ACCOUNT_OWNER_KEY) throw new DOMException("full", "QuotaExceededError");
        original.call(this, key, item);
      });
      expect(adoptAccountData(7)).toBe("blocked");
      expect(isAccountSwitchBlocked()).toBe(true);
      expect(changed).not.toHaveBeenCalled();
      expect(localStorage.getItem(guest)).toBe(value);
      expect(localStorage.getItem(ACCOUNT_OWNER_KEY)).toBeNull();
      vi.restoreAllMocks();
      expect(adoptAccountData(7)).toBe("kept");
      expect(isAccountSwitchBlocked()).toBe(false);
      expect(changed).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(guest)).toBe(value);
      expect(localStorage.getItem("cfop-coach-cross-v1:7")).toBeNull();
      expect(ACCOUNT_DATA_KEYS).not.toContain(guest);
      expect(adoptAccountData(7)).toBe("kept");
      expect(changed).toHaveBeenCalledTimes(1);
      const accountLog = "cfop-coach-cross-v1:7";
      localStorage.setItem(accountLog, value);
      expect(adoptAccountData(8)).toBe("switched");
      expect(changed).toHaveBeenCalledTimes(2);
      expect(localStorage.getItem(guest)).toBe(value);
      expect(localStorage.getItem(accountLog)).toBe(value);
      expect(localStorage.getItem("cfop-stash:7:"+accountLog)).toBeNull();
      expect(localStorage.getItem("cfop-coach-cross-v1:8")).toBeNull();
    } finally { window.removeEventListener(ACCOUNT_DATA_OWNER_CHANGED_EVENT, changed); }
  });
});
