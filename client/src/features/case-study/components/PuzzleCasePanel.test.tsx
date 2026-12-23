// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PuzzleCasePanel } from "./PuzzleCasePanel";

vi.mock("@/lib/useMediaQuery", () => ({ STACKED_STUDY_QUERY: "stacked", useMediaQuery: () => true }));
vi.mock("./CasePracticePanel", () => ({
  CasePracticeEmpty: () => null,
  CasePracticePanel: ({ preview, previewFooter }: { preview: React.ReactNode; previewFooter?: React.ReactNode }) => (
    <div>{preview}{previewFooter}</div>
  ),
}));

afterEach(cleanup);

const activeCase = { id: "a", name: "A", algorithm: "(1,0)" };

function panel(model3d: boolean) {
  const props = {
    activeCase,
    language: "vi" as const,
    caseLabel: "case",
    eventId: "sq1" as const,
    puzzle: "square1" as const,
    scrambleOf: (algorithm: string) => algorithm,
    loadingLabel: "…",
    previewProps: () => ({ model3d }),
  } as unknown as React.ComponentProps<typeof PuzzleCasePanel>;
  return render(<PuzzleCasePanel {...props} />);
}

describe("PuzzleCasePanel trên điện thoại", () => {
  it("mời xem 3D khi case dựng được mô hình", () => {
    panel(true);
    expect(screen.getByText("3D")).toBeTruthy();
  });

  it("không hiện nút 3D khi case chỉ có hình phẳng", () => {
    panel(false);
    expect(screen.queryByText("3D")).toBeNull();
  });
});
