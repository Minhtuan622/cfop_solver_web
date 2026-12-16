import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const chunk = vi.hoisted(() => ({ fail: true }));

vi.mock("@/features/puzzle-3d/components/Puzzle3DCanvas", () => {
  if (chunk.fail)
    throw new TypeError("Failed to fetch dynamically imported module: Puzzle3DCanvas.tsx");
  return { Puzzle3DCanvas: () => <div>canvas 3D</div> };
});

import { LazyPuzzle3DCanvas } from "./LazyPuzzle3DCanvas";

describe("LazyPuzzle3DCanvas", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("chunk 3D hỏng tải thì chỉ khung 3D đổi sang thẻ lỗi, phần còn lại của trang vẫn hiện", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <main>
        <p>danh sách nước đi</p>
        <LazyPuzzle3DCanvas
          fallback={<p>Đang tải mô hình 3D…</p>}
          eventId="333"
          puzzle="3x3x3"
          scramble="R U R' U'"
          language="vi"
        />
      </main>
    );

    expect(await screen.findByText(/Không thể tạo mô hình 3D/)).toBeTruthy();
    expect(screen.getByText("danh sách nước đi")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeTruthy();

    chunk.fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("canvas 3D")).toBeTruthy();
    expect(screen.queryByText(/Không thể tạo mô hình 3D/)).toBeNull();
  });
});
