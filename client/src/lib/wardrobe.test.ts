import { describe, expect, it } from "vitest";
import { envelopeLeft, mergeWardrobes, grantPrizes, openEnvelope, parseWardrobe, toggleWear, WARDROBE_ITEMS } from "./wardrobe";

const empty = parseWardrobe(null);

describe("tủ đồ linh vật", () => {
  it("mỗi ngày mở được đúng một bao, món mới được mặc luôn", () => {
    const first = openEnvelope(empty, "2026-12-24", 1, () => 0)!;
    expect(first.item).toBe("hat-nonla");
    expect(first.wardrobe.worn.hat).toBe("hat-nonla");
    expect(openEnvelope(first.wardrobe, "2026-12-24")).toBeNull();
    const second = openEnvelope(first.wardrobe, "2026-12-25", 2, () => 0)!;
    expect(second.item).toBe("hat-beanie");
    expect(second.wardrobe.owned).toEqual(["hat-nonla", "hat-beanie"]);
  });

  it("đủ bộ thì hết bao", () => {
    const full = parseWardrobe({ owned: [...WARDROBE_ITEMS] });
    expect(envelopeLeft(full, "2027-01-01")).toBe(false);
  });

  it("chạm lần nữa thì cởi, món chưa có thì không mặc được", () => {
    const { wardrobe } = openEnvelope(empty, "2026-12-24", 1, () => 0)!;
    expect(toggleWear(wardrobe, "hat-nonla", 2).worn.hat).toBeUndefined();
    expect(toggleWear(wardrobe, "hat-crown", 2)).toBe(wardrobe);
  });

  it("bỏ dữ liệu lạ", () => {
    expect(parseWardrobe({ owned: ["hat-nonla", "x", 3], worn: { glasses: "hat-nonla", hat: "hat-crown" }, openedDay: "mai" })).toEqual({
      owned: ["hat-nonla"],
      worn: {},
      openedDay: "",
      updatedAt: 0,
    });
  });

  it("gộp hai máy: giữ đủ đồ, đang mặc theo bên đổi sau", () => {
    const a = { owned: ["hat-nonla"], worn: { hat: "hat-nonla" }, openedDay: "2026-12-24", updatedAt: 5 };
    const b = { owned: ["scarf-red"], worn: { scarf: "scarf-red" }, openedDay: "2026-12-25", updatedAt: 9 };
    expect(mergeWardrobes(a, b, true)).toEqual({ owned: ["scarf-red", "hat-nonla"], worn: { scarf: "scarf-red" }, openedDay: "2026-12-25", updatedAt: 9 });
  });

  it("đồ giải thưởng: nhận theo giải đã thắng, mặc luôn, không tính vào lì xì", () => {
    const won = grantPrizes(empty, ["fastest333", "fastest222", "diligent", "voter", "cuber"], 5)!;
    expect(won.owned).toEqual(["hat-cup", "scarf-flame"]);
    expect(won.worn).toEqual({ hat: "hat-cup", scarf: "scarf-flame" });
    expect(grantPrizes(won, ["diligent"])).toBeNull();
    expect(parseWardrobe(won).owned).toEqual(["hat-cup", "scarf-flame"]);
    const nearly = parseWardrobe({ owned: [...WARDROBE_ITEMS.slice(1), "hat-cup"] });
    expect(envelopeLeft(nearly, "2027-01-01")).toBe(true);
  });
});
