/**
 * Bộ nhớ đệm phiên đăng nhập trong tiến trình.
 *
 * Mỗi request tRPC đều đọc phiên để biết ai đang gọi. Khi đông người dùng, việc
 * này chiếm phần lớn số truy vấn tới MySQL, nên kết quả được giữ lại một lúc
 * ngắn. Mọi chỗ ghi vào tài khoản hoặc phiên (đăng xuất, thu hồi, đổi mật khẩu,
 * sửa hồ sơ, xoá tài khoản) đều gọi `invalidate*` trong `server/db/account.ts`,
 * nên trên cùng một máy chủ thay đổi có hiệu lực ngay. Nếu chạy nhiều bản sao
 * máy chủ, bản sao khác thấy thay đổi chậm tối đa `ttlMs`.
 */
type Entry<T> = { value: T; accountId: number; cachedUntil: number };

export type SessionCacheOptions = { ttlMs: number; maxEntries: number };

export class SessionCache<T> {
  // Map giữ thứ tự chèn: phần tử đầu tiên là phần tử lâu chưa dùng nhất (LRU).
  private readonly entries = new Map<string, Entry<T>>();
  private readonly byAccount = new Map<number, Set<string>>();
  // Tăng mỗi lần xoá đệm. Một lượt đọc DB bắt đầu trước lần xoá sẽ không được ghi
  // vào đệm, để không giữ lại dữ liệu cũ vừa bị thay đổi.
  private invalidations = 0;

  constructor(private readonly options: SessionCacheOptions) {}

  get(tokenHash: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(tokenHash);
    if (!entry) return undefined;
    if (entry.cachedUntil <= now) {
      this.remove(tokenHash, entry);
      return undefined;
    }
    this.entries.delete(tokenHash);
    this.entries.set(tokenHash, entry);
    return entry.value;
  }

  /** Mốc lấy trước khi đọc DB; truyền lại cho `set`. */
  generation() {
    return this.invalidations;
  }

  set(tokenHash: string, accountId: number, value: T, expiresAt: number, readGeneration = this.invalidations, now = Date.now()) {
    if (readGeneration !== this.invalidations) return;
    const previous = this.entries.get(tokenHash);
    if (previous) this.remove(tokenHash, previous);
    const cachedUntil = Math.min(now + this.options.ttlMs, expiresAt);
    if (cachedUntil <= now) return;
    this.entries.set(tokenHash, { value, accountId, cachedUntil });
    let hashes = this.byAccount.get(accountId);
    if (!hashes) {
      hashes = new Set();
      this.byAccount.set(accountId, hashes);
    }
    hashes.add(tokenHash);
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.remove(oldest.value, this.entries.get(oldest.value)!);
    }
  }

  invalidateToken(tokenHash: string) {
    this.invalidations += 1;
    const entry = this.entries.get(tokenHash);
    if (entry) this.remove(tokenHash, entry);
  }

  invalidateAccount(accountId: number) {
    this.invalidations += 1;
    const hashes = this.byAccount.get(accountId);
    if (!hashes) return;
    for (const hash of Array.from(hashes)) this.entries.delete(hash);
    this.byAccount.delete(accountId);
  }

  clear() {
    this.invalidations += 1;
    this.entries.clear();
    this.byAccount.clear();
  }

  size() {
    return this.entries.size;
  }

  private remove(tokenHash: string, entry: Entry<T>) {
    this.entries.delete(tokenHash);
    const hashes = this.byAccount.get(entry.accountId);
    if (!hashes) return;
    hashes.delete(tokenHash);
    if (!hashes.size) this.byAccount.delete(entry.accountId);
  }
}
