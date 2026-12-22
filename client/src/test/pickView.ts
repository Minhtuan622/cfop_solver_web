import { fireEvent, screen } from "@testing-library/react";

/** Đổi mục xem qua nút Tùy chọn (nút cuối cùng nếu trang có nhiều). */
export function pickView(name: string | RegExp) {
  const buttons = screen.getAllByRole("button", { name: /^(Tùy chọn|Options)$/ });
  fireEvent.click(buttons[0]!);
  fireEvent.click(screen.getByRole("radio", { name }));
}

export function viewOptions() {
  fireEvent.click(screen.getAllByRole("button", { name: /^(Tùy chọn|Options)$/ })[0]!);
  return screen.getAllByRole("radio");
}

/** Chọn một mục trong ô chọn (Radix Select) bằng bàn phím. */
export function pickOption(label: string | RegExp, name: string | RegExp) {
  Element.prototype.scrollIntoView ??= () => {};
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "ArrowDown" });
  fireEvent.keyDown(screen.getByRole("option", { name }), { key: "Enter" });
}
