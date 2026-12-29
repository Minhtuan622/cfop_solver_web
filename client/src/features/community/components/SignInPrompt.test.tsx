import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SIGN_IN_EVENT } from "@/lib/signInRequest";
import { GroupSectionPicker } from "./GroupSectionPicker";
import { SignInPrompt } from "./SignInPrompt";

beforeEach(() => localStorage.setItem("cfop-language", "vi"));
afterEach(() => { cleanup(); localStorage.clear(); });

it.each([
  ["friends", "Đăng nhập để kết bạn"],
  ["groups", "Đăng nhập để tham gia nhóm"],
  ["messages", "Đăng nhập để xem tin nhắn"],
  ["saved", "Đăng nhập để xem bài đã lưu"],
] as const)("lời mời đăng nhập của %s nói đúng việc định làm", (purpose, title) => {
  const asked = vi.fn();
  window.addEventListener(SIGN_IN_EVENT, asked);
  render(<LanguageProvider><SignInPrompt purpose={purpose} /></LanguageProvider>);
  expect(screen.getByText(title)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  expect(asked).toHaveBeenCalledOnce();
  window.removeEventListener(SIGN_IN_EVENT, asked);
});

it("tên mục nhóm là nút đổi mục và đọc được mục hiện tại", () => {
  const onChange = vi.fn();
  render(
    <LanguageProvider>
      <GroupSectionPicker value="posts" options={[{ value: "posts", label: "Bài viết" }, { value: "chat", label: "Trò chuyện" }]} onChange={onChange} />
    </LanguageProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Đổi mục nhóm, hiện tại Bài viết" }));
  fireEvent.click(screen.getByRole("radio", { name: "Trò chuyện" }));
  expect(onChange).toHaveBeenCalledWith("chat");
});
