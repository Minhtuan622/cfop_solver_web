import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ProfileWcaSection } from "./ProfileWcaSection";

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return {
    useLanguage: () => ({
      language: "vi" as const,
      t: (key: string, params?: Record<string, string | number>) => translate("vi", key, params),
    }),
  };
});

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});

afterEach(cleanup);

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Tùy chọn" }));
}

const baseProps = {
  wcaProfile: undefined,
  refreshing: false,
  loading: false,
  entries: [],
  oauthConfigured: true,
  oauthPending: false,
  onStartOAuth: () => undefined,
  unlinkPending: false,
};

describe("ProfileWcaSection: gỡ liên kết WCA", () => {
  it("chưa liên kết WCA thì không có menu gỡ liên kết", () => {
    render(<ProfileWcaSection {...baseProps} wcaId={null} onUnlink={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Tùy chọn" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Gỡ liên kết" })).toBeNull();
  });

  it("hỏi xác nhận trước khi gỡ; Hủy thì không gỡ", async () => {
    const user = userEvent.setup();
    const onUnlink = vi.fn();
    render(<ProfileWcaSection {...baseProps} wcaId="2016ABCD01" onUnlink={onUnlink} />);
    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Gỡ liên kết" }));
    expect(screen.getByText("Gỡ liên kết WCA?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onUnlink).not.toHaveBeenCalled();
    expect(screen.queryByText("Gỡ liên kết WCA?")).toBeNull();

    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Gỡ liên kết" }));
    const dialog = screen.getByRole("dialog");
    const confirm = Array.from(dialog.querySelectorAll("button")).find(button => button.textContent === "Gỡ liên kết");
    fireEvent.click(confirm!);
    expect(onUnlink).toHaveBeenCalledTimes(1);
  });

  it("khoá mục gỡ trong lúc đang gỡ", async () => {
    const user = userEvent.setup();
    render(<ProfileWcaSection {...baseProps} wcaId="2016ABCD01" unlinkPending onUnlink={() => undefined} />);
    await openMenu(user);
    expect(screen.getByRole("menuitem", { name: "Đang gỡ…" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("ProfileWcaSection: liên kết WCA", () => {
  it("chưa liên kết và máy chủ sẵn sàng: nút Liên kết bấm được", () => {
    const onStartOAuth = vi.fn();
    render(<ProfileWcaSection {...baseProps} wcaId={null} onStartOAuth={onStartOAuth} onUnlink={() => undefined} />);
    const button = screen.getByRole("button", { name: "Liên kết bằng WCA" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onStartOAuth).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Tạm thời chưa liên kết WCA được.")).toBeNull();
  });

  it("máy chủ chưa cấu hình: nút khoá, chỉ báo ngắn và không lộ hướng dẫn cấu hình", () => {
    render(<ProfileWcaSection {...baseProps} wcaId={null} oauthConfigured={false} onUnlink={() => undefined} />);
    expect(screen.getByRole("button", { name: "Liên kết bằng WCA" })).toBeDisabled();
    expect(screen.getByText("Tạm thời chưa liên kết WCA được.")).toBeInTheDocument();
    expect(screen.queryByText(/WCA_CLIENT_ID|biến môi trường/)).toBeNull();
  });

  it("đang kiểm tra cấu hình thì nút khoá nhưng chưa kêu lỗi", () => {
    render(<ProfileWcaSection {...baseProps} wcaId={null} oauthConfigured={undefined} onUnlink={() => undefined} />);
    expect(screen.getByRole("button", { name: "Liên kết bằng WCA" })).toBeDisabled();
    expect(screen.queryByText("Tạm thời chưa liên kết WCA được.")).toBeNull();
  });

  it("đã liên kết thì không còn nút Liên kết, Mở WCA nằm trong menu", async () => {
    const user = userEvent.setup();
    render(<ProfileWcaSection {...baseProps} wcaId="2016ABCD01" onUnlink={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Liên kết bằng WCA" })).toBeNull();
    await openMenu(user);
    expect(screen.getByRole("menuitem", { name: /Mở WCA/ })).toHaveAttribute("href", expect.stringContaining("2016ABCD01"));
  });
});
