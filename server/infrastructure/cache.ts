type CacheEntry<T> = {
  value?: T;
  pending?: Promise<T>;
  expiresAt: number;
  touchedAt: number;
};

export type CacheOptions = {
  ttlMs: number;
  maxEntries?: number;
};

export class TtlCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;

  constructor(private readonly options: CacheOptions) {
    this.maxEntries = Math.max(1, options.maxEntries ?? 128);
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key);
    if (!entry || entry.pending || entry.expiresAt <= now) {
      if (entry && !entry.pending && entry.expiresAt <= now) this.entries.delete(key);
      return undefined;
    }
    entry.touchedAt = now;
    // Đưa về cuối Map để thứ tự chèn của Map luôn là thứ tự dùng gần nhất (LRU), khỏi phải sắp xếp khi dọn.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  async getOrSet(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
    const cached = this.get(key, now);
    if (cached !== undefined) return cached;

    const existing = this.entries.get(key)?.pending;
    if (existing) return existing;

    const marker: CacheEntry<T> = { expiresAt: Number.POSITIVE_INFINITY, touchedAt: now };
    const pending = load().then((value) => {
      // Nếu khoá đã bị xoá (invalidate) trong lúc đang tải thì không ghi giá trị cũ đè lại.
      if (this.entries.get(key) === marker) {
        const timestamp = Date.now();
        this.entries.delete(key);
        this.entries.set(key, { value, expiresAt: timestamp + this.options.ttlMs, touchedAt: timestamp });
        this.evictIfNeeded();
      }
      return value;
    }).catch((error) => {
      if (this.entries.get(key) === marker) this.entries.delete(key);
      throw error;
    });
    marker.pending = pending;
    this.entries.set(key, marker);
    this.evictIfNeeded();
    return pending;
  }

  invalidate(key?: string) {
    if (key === undefined) this.entries.clear();
    else this.entries.delete(key);
  }

  stats() {
    return { size: this.entries.size, keys: Array.from(this.entries.keys()) };
  }

  /** Xoá mục dùng lâu nhất (đầu Map). O(1) mỗi lần thay vì sắp xếp toàn bộ cache. */
  private evictIfNeeded() {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) return;
      this.entries.delete(oldest.value);
    }
  }
}

export function cacheKey(parts: readonly (string | number | null | undefined)[]) {
  return parts.map((part) => `${String(part ?? "").length}:${String(part ?? "")}`).join("|");
}
