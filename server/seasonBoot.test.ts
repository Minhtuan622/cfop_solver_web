import { describe, expect, it } from "vitest";
import { seasonBootPlugin } from "../vite.config";

type Tag = { children: string };

const script = (seasonBootPlugin().transformIndexHtml as () => Tag[])()[0].children;

function boot(saved: Record<string, string>, today: Date, lang = "vi"): string | undefined {
  const dataset: Record<string, string> = {};
  const window = { localStorage: { getItem: (key: string) => saved[key] ?? null } };
  class FixedDate extends Date {
    constructor() {
      super(today.getTime());
    }
  }
  new Function("window", "document", "navigator", "Date", script)(
    window,
    { documentElement: { lang, dataset } },
    { languages: [lang], language: lang },
    FixedDate,
  );
  return dataset.season;
}

describe("màu dịp lễ có ngay từ khung hình đầu", () => {
  const christmas = new Date(2026, 11, 24, 12);

  it("đặt đúng bộ theo ngày", () => {
    expect(boot({}, christmas)).toBe("noel");
    expect(boot({}, new Date(2027, 0, 22, 12))).toBe("tet");
  });

  it("theo lựa chọn trong Cài đặt", () => {
    expect(boot({ "cfop-season-decor": "off" }, christmas)).toBeUndefined();
    expect(boot({ "cfop-season-decor": "halloween" }, christmas)).toBe("halloween");
    expect(boot({}, new Date(2026, 5, 10, 12))).toBeUndefined();
  });
});
