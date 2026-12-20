import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Replay from "./Replay";

const mocks = vi.hoisted(() => ({
  search: "",
  shareOrCopy: vi.fn(),
}));

vi.mock("wouter", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useSearch: () => mocks.search,
}));

vi.mock("@/components/common/PuzzleScramblePreview", () => ({
  PuzzleScramblePreview: () => <div data-testid="cube-preview" />,
}));

vi.mock("@/lib/share", () => ({
  shareOrCopy: (...args: unknown[]) => mocks.shareOrCopy(...args),
}));

afterEach(() => cleanup());

beforeEach(() => {
  localStorage.clear();
  mocks.search = "";
  mocks.shareOrCopy.mockResolvedValue("copied");
});

describe("Replay page", () => {
  it("shows invalid state with recovery links when URL params are missing", () => {
    render(<Replay />);

    expect(
      screen.getByText("Liên kết không hợp lệ hoặc lời giải không giải xong scramble"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở Bấm giờ" })).toHaveAttribute(
      "href",
      "/timer",
    );
    expect(screen.getByRole("link", { name: "Mở Bộ giải" })).toHaveAttribute(
      "href",
      "/learn/solve",
    );
  });

  it("renders 3D replay stage, metrics, scramble, solution, and toggles replay label", async () => {
    mocks.search =
      "?event=333&scramble=R+U+R%27+U%27&solution=U+R+U%27+R%27&ms=2500&frame=wca";
    render(<Replay />);

    await waitFor(() => {
      expect(screen.getByTestId("cube-preview")).toBeInTheDocument();
    });

    expect(screen.getByText("00:02.50")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("1.60")).toBeInTheDocument();
    expect(screen.getByText("· Khung WCA")).toBeInTheDocument();

    const playBtn = screen.getByRole("button", { name: "Phát lời giải" });
    expect(playBtn).toBeEnabled();
    fireEvent.click(playBtn);
    expect(
      screen.getByRole("button", { name: "Phát lại từ đầu" }),
    ).toBeInTheDocument();
  });

  it("triggers share helper when clicking Share replay link", async () => {
    mocks.search =
      "?event=333&scramble=R+U+R%27+U%27&solution=U+R+U%27+R%27&ms=2500&frame=wca";
    render(<Replay />);

    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ link xem lại" }));

    expect(mocks.shareOrCopy).toHaveBeenCalledTimes(1);
  });
});
