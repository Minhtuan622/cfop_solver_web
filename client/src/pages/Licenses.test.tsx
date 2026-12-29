// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { THIRD_PARTY_LICENSES } from "@/features/info/data/thirdPartyLicenses";
import Licenses from "./Licenses";

afterEach(cleanup);

const rows = () => within(screen.getByRole("list", { name: "Gói mã nguồn mở" })).getAllByRole("listitem");

describe("trang giấy phép", () => {
  it("mở ra là đủ mọi gói, để tìm trong trang của trình duyệt vẫn thấy", () => {
    render(<Licenses />);
    expect(rows()).toHaveLength(THIRD_PARTY_LICENSES.length);
  });

  it("chọn một giấy phép thì lọc đúng nhóm, chọn lại thì bỏ lọc", () => {
    render(<Licenses />);
    const isc = THIRD_PARTY_LICENSES.filter(item => item.license === "ISC").length;
    const chip = screen.getByRole("button", { name: `ISC · ${isc}` });
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(rows()).toHaveLength(isc);
    expect(screen.getByRole("status").textContent).toBe(`${isc} trên ${THIRD_PARTY_LICENSES.length} gói`);
    fireEvent.click(chip);
    expect(rows()).toHaveLength(THIRD_PARTY_LICENSES.length);
  });
});
