import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/nativeApp", () => ({ isNativeApp: () => false, startNativeSignIn: vi.fn() }));
vi.mock("@/lib/inAppBrowser", () => ({ isInAppBrowser: () => false }));
vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: (key: string, params?: Record<string, string>) => `${key}${params?.name ? `:${params.name}` : ""}` }),
}));

const script = (host: string) => document.head.querySelector<HTMLScriptElement>(`script[src*="${host}"]`);

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "gia");
  vi.stubEnv("VITE_FACEBOOK_APP_ID", "gia");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  document.head.querySelectorAll("script").forEach(node => node.remove());
  delete window.google;
  delete window.FB;
});

describe("đăng nhập bằng dịch vụ ngoài", () => {
  it("Google bị chặn thì báo, bấm lại tải script mới", async () => {
    const { GoogleSignInButton } = await import("./GoogleSignInButton");
    render(<GoogleSignInButton enabled pending={false} onCredential={vi.fn()} />);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    const first = script("accounts.google.com")!;
    await act(async () => { first.onerror?.(new Event("error")); });
    expect(await screen.findByRole("alert")).toHaveTextContent("account.providerFailed:Google");
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(script("accounts.google.com")).not.toBeNull());
    expect(script("accounts.google.com")).not.toBe(first);
  });

  it("Facebook: bị chặn thì báo; hủy thì nói đã đóng; máy chủ từ chối thì vẫn bấm lại được", async () => {
    const { FacebookSignInButton } = await import("./FacebookSignInButton");
    const onAccessToken = vi.fn();
    render(<FacebookSignInButton enabled pending={false} onAccessToken={onAccessToken} />);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    await act(async () => { script("connect.facebook.net")!.onerror?.(new Event("error")); });
    expect(await screen.findByRole("alert")).toHaveTextContent("account.providerFailed:Facebook");

    let token: string | undefined;
    window.FB = { init: vi.fn(), login: callback => callback({ authResponse: token ? { accessToken: token } : null }) };
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("account.providerClosed:Facebook"));
    expect(button).toBeEnabled();

    token = "gia";
    fireEvent.click(button);
    await waitFor(() => expect(onAccessToken).toHaveBeenCalledWith("gia"));
    // `pending` do nơi dùng truyền vào; máy chủ từ chối xong thì nút không được kẹt ở trạng thái chờ.
    expect(button).toBeEnabled();
  });
});
