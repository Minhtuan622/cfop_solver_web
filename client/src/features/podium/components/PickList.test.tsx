import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { translate } from "@/lib/i18n";
import { PickList } from "./PickList";

afterEach(cleanup);

const competitors = Array.from({ length: 14 }, (_, index) => ({
  name: `Nguyễn ${index + 1}`,
  wcaId: `2020NGUY${String(index + 1).padStart(2, "0")}`,
  single: { best: null },
  average: { best: null },
}));

describe("PickList với nhiều người trùng họ", () => {
  it("báo số đang hiện và cho xem thêm để chọn được người thứ 9", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(
      <LanguageProvider>
        <PickList eventId="333" sortBy="average" competitors={competitors} chosen={[competitors[0]!]} onPick={onPick} />
      </LanguageProvider>
    );
    await user.type(screen.getByRole("textbox", { name: translate("vi", "podium.search") }), "Nguyen");
    expect(screen.getByRole("status")).toHaveTextContent(translate("vi", "podium.shown", { shown: 8, total: 13 }));
    expect(screen.queryByRole("button", { name: /2020NGUY10/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: translate("vi", "podium.showMore") }));
    await user.click(screen.getByRole("button", { name: /2020NGUY10/ }));
    expect(onPick).toHaveBeenCalledWith({ name: "Nguyễn 10", wcaId: "2020NGUY10" }, false);
  });
});
