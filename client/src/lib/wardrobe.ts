/**
 * Tủ đồ của linh vật. Mỗi ngày có luyện (bấm giờ hoặc ôn công thức) được mở một bao lì xì,
 * bên trong là một món chưa có; đủ bộ thì thôi. Đồng bộ theo tài khoản.
 */
import { readStoredJson, writeStoredValue } from "./browserStorage";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";

export const WARDROBE_KEY = "cfop-mascot-wardrobe-v1";
export const WARDROBE_SLOTS = ["hat", "glasses", "scarf"] as const;
export type WardrobeSlot = (typeof WARDROBE_SLOTS)[number];

export const WARDROBE_ITEMS = [
  "hat-nonla", "hat-beanie", "hat-crown", "hat-party",
  "glasses-round", "glasses-shades", "glasses-heart", "glasses-star",
  "scarf-red", "scarf-stripe", "scarf-blue", "scarf-gold",
] as const;
export type WardrobeItem = (typeof WARDROBE_ITEMS)[number];
export type Worn = Partial<Record<WardrobeSlot, WardrobeItem>>;

export type Wardrobe = {
  owned: WardrobeItem[];
  worn: Worn;
  /** Ngày mở bao gần nhất, "YYYY-MM-DD" theo giờ máy; rỗng khi chưa mở bao nào. */
  openedDay: string;
  updatedAt: number;
};

export const slotOf = (item: WardrobeItem) => item.slice(0, item.indexOf("-")) as WardrobeSlot;

const isItem = (value: unknown): value is WardrobeItem => (WARDROBE_ITEMS as readonly unknown[]).includes(value);

export function parseWardrobe(value: unknown): Wardrobe {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof Wardrobe, unknown>>;
  const owned = Array.isArray(raw.owned) ? Array.from(new Set(raw.owned.filter(isItem))) : [];
  const stored = (raw.worn && typeof raw.worn === "object" ? raw.worn : {}) as Record<string, unknown>;
  const worn: Worn = {};
  for (const slot of WARDROBE_SLOTS) {
    const item = stored[slot];
    if (isItem(item) && slotOf(item) === slot && owned.includes(item)) worn[slot] = item;
  }
  return {
    owned,
    worn,
    openedDay: typeof raw.openedDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.openedDay) ? raw.openedDay : "",
    updatedAt: Number.isSafeInteger(raw.updatedAt) && (raw.updatedAt as number) > 0 ? (raw.updatedAt as number) : 0,
  };
}

export const readWardrobe = () => parseWardrobe(readStoredJson<unknown>(WARDROBE_KEY, null));
export const writeWardrobe = (wardrobe: Wardrobe) => writeStoredValue(WARDROBE_KEY, JSON.stringify(wardrobe));

/** Người dùng vừa đổi tủ đồ: lưu rồi báo đồng bộ. */
export function saveWardrobe(wardrobe: Wardrobe) {
  writeWardrobe(wardrobe);
  notifyCfopCloudStateChanged();
}

export const wardrobeFull = (wardrobe: Wardrobe) => wardrobe.owned.length >= WARDROBE_ITEMS.length;

/** Hôm nay còn bao chưa mở (chưa tính việc đã luyện hay chưa). */
export const envelopeLeft = (wardrobe: Wardrobe, today: string) => !wardrobeFull(wardrobe) && wardrobe.openedDay < today;

/** Mở bao hôm nay: nhận một món chưa có và mặc luôn. Trả về null khi không còn bao. */
export function openEnvelope(wardrobe: Wardrobe, today: string, now = Date.now(), random = Math.random) {
  if (!envelopeLeft(wardrobe, today)) return null;
  const rest = WARDROBE_ITEMS.filter(item => !wardrobe.owned.includes(item));
  const item = rest[Math.min(rest.length - 1, Math.floor(random() * rest.length))]!;
  const next: Wardrobe = {
    owned: [...wardrobe.owned, item],
    worn: { ...wardrobe.worn, [slotOf(item)]: item },
    openedDay: today,
    updatedAt: now,
  };
  return { item, wardrobe: next };
}

/** Mặc món đang chọn, chạm lần nữa thì cởi. */
export function toggleWear(wardrobe: Wardrobe, item: WardrobeItem, now = Date.now()): Wardrobe {
  if (!wardrobe.owned.includes(item)) return wardrobe;
  const slot = slotOf(item);
  const worn = { ...wardrobe.worn };
  if (worn[slot] === item) delete worn[slot];
  else worn[slot] = item;
  return { ...wardrobe, worn, updatedAt: now };
}

/** Đồ đã có ở hai máy được gộp lại; đang mặc gì theo bên đổi sau. */
export function mergeWardrobes(local: unknown, remote: unknown, preferLocal: boolean): Wardrobe {
  const a = parseWardrobe(local);
  const b = parseWardrobe(remote);
  const latest = a.updatedAt > b.updatedAt || (a.updatedAt === b.updatedAt && preferLocal) ? a : b;
  return parseWardrobe({
    owned: [...b.owned, ...a.owned],
    worn: latest.worn,
    openedDay: a.openedDay > b.openedDay ? a.openedDay : b.openedDay,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  });
}
