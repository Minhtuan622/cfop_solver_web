import { fireEvent, screen } from "@testing-library/react";

/** Nút đổi mục xem: "Tùy chọn", hoặc tên mục kèm nhãn "Đổi mục…" ở các trang WCA. */
const VIEW_BUTTON = /^(Tùy chọn|Options)$|^(Đổi mục|Change (WCA|competition) section)/;

/** Đổi mục xem qua nút Tùy chọn (nút đầu tiên nếu trang có nhiều). */
export function pickView(name: string | RegExp) {
  const buttons = screen.getAllByRole("button", { name: VIEW_BUTTON });
  fireEvent.click(buttons[0]!);
  fireEvent.click(screen.getByRole("radio", { name }));
}

export function viewOptions() {
  fireEvent.click(screen.getAllByRole("button", { name: VIEW_BUTTON })[0]!);
  return screen.getAllByRole("radio");
}

/** Chọn một mục trong ô chọn (Radix Select) bằng bàn phím. */
export function pickOption(label: string | RegExp, name: string | RegExp) {
  Element.prototype.scrollIntoView ??= () => {};
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "ArrowDown" });
  fireEvent.keyDown(screen.getByRole("option", { name }), { key: "Enter" });
}
