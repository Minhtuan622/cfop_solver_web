// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useTabFlag } from "./useTabFlag";

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
};

describe("useTabFlag", () => {
  afterEach(() => setHidden(false));

  it("gắn nhãn khi giá trị đổi lúc tab ẩn và gỡ khi quay lại", () => {
    document.title = "Phòng";
    const { rerender } = renderHook(({ round }) => useTabFlag(round, "Lượt mới"), { initialProps: { round: 1 } });
    setHidden(true);
    rerender({ round: 2 });
    expect(document.title).toBe("● Lượt mới · Phòng");
    setHidden(false);
    expect(document.title).toBe("Phòng");
  });

  it("báo cả lượt đầu khi phòng đang chờ, không báo lúc mới tải xong", () => {
    document.title = "Phòng";
    const { rerender } = renderHook(({ round }) => useTabFlag(round, "Lượt mới"), { initialProps: { round: undefined as number | null | undefined } });
    setHidden(true);
    rerender({ round: null });
    expect(document.title).toBe("Phòng");
    rerender({ round: 1 });
    expect(document.title).toBe("● Lượt mới · Phòng");
  });

  it("không làm gì khi đang nhìn tab", () => {
    document.title = "Phòng";
    const { rerender } = renderHook(({ round }) => useTabFlag(round, "Lượt mới"), { initialProps: { round: 1 } });
    rerender({ round: 2 });
    expect(document.title).toBe("Phòng");
  });
});
