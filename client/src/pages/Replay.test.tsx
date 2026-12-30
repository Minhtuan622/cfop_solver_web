import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Replay from "./Replay";
import { sessionToHistoryEntry } from "@/features/video-analysis/lib/historyAdapter";
import { buildReplayPath } from "@/lib/replayLink";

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

afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });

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

  it("preserves video provenance from reviewed notation to shared replay without claiming measured TPS", async () => {
    const entry = sessionToHistoryEntry({
      scramble: "R U", inspection: "", startMs: 0, endMs: 1800,
      moves: ["U'", "M", "M'", "R'"].map((move, index) => ({
        move, startMs: [100, 400, 600, 800][index],
        endMs: [100, 400, 600, 800][index], confidence: 1,
      })),
    })!;
    expect(entry.solution).toBe("U' R L' R' L R'");
    const path = buildReplayPath({ ...entry, penalty: "+2", frame: "wca" });
    window.history.replaceState(null, "", path);
    mocks.search = new URL(path, window.location.origin).search;
    render(<Replay />);
    await screen.findByTestId("cube-preview");
    expect(screen.getByText("00:03.80+")).toBeInTheDocument();
    expect(screen.getByText(/Thời gian đã đánh dấu.*1.80/)).toBeInTheDocument();
    expect(screen.getByText("Số nước quy đổi")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.queryByText("3.33")).not.toBeInTheDocument();
    expect(screen.queryByText("TPS")).not.toBeInTheDocument();
    expect(screen.getByText(/không đo được.*tốc độ xoay thực/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ link" }));
    expect(mocks.shareOrCopy.mock.calls.at(-1)![0].url).toContain(path);
  });

  it("triggers share helper when clicking Share link", async () => {
    mocks.search =
      "?event=333&scramble=R+U+R%27+U%27&solution=U+R+U%27+R%27&ms=2500&frame=wca";
    render(<Replay />);

    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ link" }));

    expect(mocks.shareOrCopy).toHaveBeenCalledTimes(1);
  });
});
