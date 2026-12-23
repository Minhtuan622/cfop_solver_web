export type RateLimitRule = {
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
};

type Bucket = {
  count: number;
  resetAt: number;
};

/** Khoảng cách tối thiểu giữa hai lần quét bucket hết hạn. */
const SWEEP_INTERVAL_MS = 1_000;

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweepAt = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxBuckets = 10_000) {}

  consume(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
    const bucket = this.buckets.get(key);
    const active = bucket && bucket.resetAt > now ? bucket : undefined;

    if (!active) {
      const fresh: Bucket = { count: 1, resetAt: now + rule.windowMs };
      // Xoá rồi chèn lại để bucket mới nhất luôn nằm cuối Map; bucket cũ nhất nằm đầu.
      this.buckets.delete(key);
      this.buckets.set(key, fresh);
      this.evictIfNeeded(now);
      return {
        allowed: true,
        remaining: Math.max(0, rule.limit - 1),
        retryAfterMs: rule.windowMs,
        limit: rule.limit,
      };
    }

    active.count += 1;
    if (active.count > rule.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, active.resetAt - now),
        limit: rule.limit,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - active.count),
      retryAfterMs: Math.max(0, active.resetAt - now),
      limit: rule.limit,
    };
  }

  peek(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      return {
        allowed: true,
        remaining: rule.limit,
        retryAfterMs: rule.windowMs,
        limit: rule.limit,
      };
    }
    return {
      allowed: bucket.count < rule.limit,
      remaining: Math.max(0, rule.limit - bucket.count),
      retryAfterMs: Math.max(0, bucket.resetAt - now),
      limit: rule.limit,
    };
  }

  reset(key?: string) {
    if (key === undefined) this.buckets.clear();
    else this.buckets.delete(key);
  }

  size(): number {
    return this.buckets.size;
  }

  /**
   * Trước đây mỗi khoá mới đều quét toàn bộ Map và sắp xếp khi đầy, nên khi có rất nhiều IP
   * thì mỗi request tốn O(n log n). Giờ chỉ quét bucket hết hạn tối đa mỗi giây một lần
   * (hoặc khi đầy), và khi vẫn đầy thì bỏ bucket tạo sớm nhất ở đầu Map.
   */
  private evictIfNeeded(now: number) {
    const full = this.buckets.size > this.maxBuckets;
    if (full || now - this.lastSweepAt >= SWEEP_INTERVAL_MS || now < this.lastSweepAt) {
      this.lastSweepAt = now;
      for (const [key, bucket] of this.buckets) {
        if (bucket.resetAt <= now) this.buckets.delete(key);
      }
    }
    while (this.buckets.size > this.maxBuckets) {
      const oldest = this.buckets.keys().next();
      if (oldest.done) return;
      this.buckets.delete(oldest.value);
    }
  }
}

export function clientAddress(
  req: {
    headers: Record<string, string | string[] | undefined>;
    socket?: { remoteAddress?: string };
    ip?: string;
  },
  trustProxy = false
): string {
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    if (value) {
      const hops = value
        .split(",")
        .map(hop => hop.trim())
        .filter(Boolean);
      // TRUST_PROXY là số lớp proxy đứng trước máy chủ (ví dụ 2 khi có CDN rồi tới bộ định tuyến): địa chỉ của
      // khách nằm cách cuối chuỗi đúng chừng đó. Giá trị không phải số thì coi như một lớp.
      const layers = Number(process.env.TRUST_PROXY);
      const back = Number.isInteger(layers) && layers > 1 ? layers : 1;
      if (hops.length) return hops[Math.max(0, hops.length - back)];
    }
    const ip = typeof req.ip === "string" ? req.ip.trim() : "";
    if (ip) return ip;
  }
  const remote = req.socket?.remoteAddress?.trim();
  return remote || "unknown";
}
