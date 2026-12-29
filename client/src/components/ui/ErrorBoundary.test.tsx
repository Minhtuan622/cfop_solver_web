import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ErrorBoundary from "./ErrorBoundary";

function Boom(): never {
  throw new Error("secret internal detail");
}

describe("ErrorBoundary", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows a friendly message instead of the stack", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("heading", { name: /lỗi không mong muốn/i })).toBeTruthy();
    expect(screen.queryByText(/secret internal detail/)).toBeNull();
    expect(document.querySelector("pre")).toBeNull();
  });

  it("keeps rendering the children while nothing fails", () => {
    render(
      <ErrorBoundary>
        <p>everything is fine</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText("everything is fine")).toBeTruthy();
  });

  it("offers a way back home and says when only part of the site failed to load", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    window.history.replaceState(null, "", "/donate");
    const Broken = (): never => {
      throw new TypeError("Failed to fetch dynamically imported module: https://example.test/assets/Donate-1.js");
    };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole("heading", { name: "Chưa tải được trang này" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tải lại trang" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Về trang chủ" }).getAttribute("href")).toBe("/");
    window.history.replaceState(null, "", "/");
  });

  it("names the lost connection instead when the device is offline", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const Broken = (): never => {
      throw new TypeError("Importing a module script failed.");
    };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole("heading", { name: /Đang mất mạng/ })).toBeTruthy();
  });

  it("recovers when the reset key changes", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const view = render(<ErrorBoundary resetKey="/a"><Boom /></ErrorBoundary>);
    view.rerender(<ErrorBoundary resetKey="/b"><p>next page</p></ErrorBoundary>);
    expect(screen.getByText("next page")).toBeTruthy();
  });
});
