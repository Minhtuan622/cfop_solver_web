import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ProfileHero } from "./ProfileHero";
import { ProfileWcaSection, WcaUnlinkDialog } from "./ProfileWcaSection";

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

const account = { displayName: "Nguyễn Minh Tuấn", bio: null, avatarUrl: null };
const baseSection = {
  wcaProfile: undefined,
  refreshing: false,
  loading: false,
  entries: [],
  oauthConfigured: true,
  oauthPending: false,
  onStartOAuth: () => undefined,
};

function renderHero(wca: Parameters<typeof ProfileHero>[0]["wca"]) {
  render(<ProfileHero account={account} goalLabel="15s" wca={wca} onEdit={() => undefined} onChangePassword={() => undefined} onDelete={() => undefined} />);
}
const linked = { id: "2016ABCD01", country: "Việt Nam", profileUrl: "https://www.worldcubeassociation.org/persons/2016ABCD01", unlinkPending: false, onUnlink: () => undefined };

describe("ProfileHero: một nút Tùy chọn cho mọi chức năng", () => {
  const rowNames = () =>
    within(screen.getByRole("dialog"))
      .getAllByRole("button")
      .map(button => button.textContent)
      .filter(name => name && !/Đóng|Close/.test(name));

  it("chưa liên kết WCA: bảng tùy chọn chỉ có Chỉnh sửa hồ sơ, Đổi mật khẩu, Xóa tài khoản", async () => {
    const user = userEvent.setup();
    renderHero(null);
    await user.click(screen.getByRole("button", { name: "Tùy chọn" }));
    expect(rowNames()).toEqual(["Chỉnh sửa hồ sơ", "Đổi mật khẩu", "Xóa tài khoản"]);
  });

  it("đã liên kết: thêm Mở WCA và Gỡ liên kết, hiện WCA ID và quốc gia ngay trên card", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderHero(linked);
    expect(screen.getByText("2016ABCD01")).toBeInTheDocument();
    expect(screen.getByText("Việt Nam")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tùy chọn" }));
    expect(screen.getByRole("button", { name: "Gỡ liên kết" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mở WCA" }));
    expect(open).toHaveBeenCalledWith(expect.stringContaining("2016ABCD01"), "_blank", "noopener,noreferrer");
    open.mockRestore();
  });

  it("chọn Gỡ liên kết thì gọi onUnlink; đang gỡ thì mục bị khoá", async () => {
    const user = userEvent.setup();
    const onUnlink = vi.fn();
    renderHero({ ...linked, onUnlink });
    await user.click(screen.getByRole("button", { name: "Tùy chọn" }));
    await user.click(screen.getByRole("button", { name: "Gỡ liên kết" }));
    expect(onUnlink).toHaveBeenCalledTimes(1);
    cleanup();
    renderHero({ ...linked, unlinkPending: true });
    await user.click(screen.getByRole("button", { name: "Tùy chọn" }));
    expect(screen.getByRole("button", { name: "Đang gỡ…" })).toBeDisabled();
  });
});

describe("WcaUnlinkDialog", () => {
  it("hỏi xác nhận; Hủy thì không gỡ", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<WcaUnlinkDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />);
    expect(screen.getByText("Gỡ liên kết WCA?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("xác nhận thì đóng hộp và gỡ", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<WcaUnlinkDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} />);
    const dialog = screen.getByRole("dialog");
    const confirm = Array.from(dialog.querySelectorAll("button")).find(button => button.textContent === "Gỡ liên kết");
    fireEvent.click(confirm!);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ProfileWcaSection: liên kết WCA", () => {
  it("chưa liên kết và máy chủ sẵn sàng: nút Liên kết bấm được", () => {
    const onStartOAuth = vi.fn();
    render(<ProfileWcaSection {...baseSection} wcaId={null} onStartOAuth={onStartOAuth} />);
    const button = screen.getByRole("button", { name: "Liên kết bằng WCA" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onStartOAuth).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Tạm thời chưa liên kết WCA được.")).toBeNull();
  });

  it("máy chủ chưa cấu hình: nút khoá, chỉ báo ngắn và không lộ hướng dẫn cấu hình", () => {
    render(<ProfileWcaSection {...baseSection} wcaId={null} oauthConfigured={false} />);
    expect(screen.getByRole("button", { name: "Liên kết bằng WCA" })).toBeDisabled();
    expect(screen.getByText("Tạm thời chưa liên kết WCA được.")).toBeInTheDocument();
    expect(screen.queryByText(/WCA_CLIENT_ID|biến môi trường/)).toBeNull();
  });

  it("đang kiểm tra cấu hình thì nút khoá nhưng chưa kêu lỗi", () => {
    render(<ProfileWcaSection {...baseSection} wcaId={null} oauthConfigured={undefined} />);
    expect(screen.getByRole("button", { name: "Liên kết bằng WCA" })).toBeDisabled();
    expect(screen.queryByText("Tạm thời chưa liên kết WCA được.")).toBeNull();
  });

  it("đã liên kết thì không còn khối Liên kết", () => {
    render(<ProfileWcaSection {...baseSection} wcaId="2016ABCD01" />);
    expect(screen.queryByRole("button", { name: "Liên kết bằng WCA" })).toBeNull();
  });
});
