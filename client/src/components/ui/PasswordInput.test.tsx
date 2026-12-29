// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PasswordInput } from "./PasswordInput";

afterEach(cleanup);

describe("ô mật khẩu", () => {
  it("hiện và ẩn chữ mà giữ nguyên nội dung, focus và chỗ con trỏ", async () => {
    render(<PasswordInput label="Mật khẩu" autoComplete="current-password" defaultValue="matkhau-mau" />);
    const field = screen.getByLabelText("Mật khẩu") as HTMLInputElement;
    expect(field.type).toBe("password");
    field.focus();
    field.setSelectionRange(3, 3);
    fireEvent.click(screen.getByRole("button", { name: "Hiện chữ đang gõ" }));
    expect(field.type).toBe("text");
    expect(field.value).toBe("matkhau-mau");
    expect(document.activeElement).toBe(field);
    await waitFor(() => expect(field.selectionStart).toBe(3));
    fireEvent.click(screen.getByRole("button", { name: "Ẩn chữ đang gõ" }));
    expect(field.type).toBe("password");
  });
});
