// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

vi.mock("@/components/common/CubeNet", () => ({ CubeNet: () => null }));
vi.mock("../lib/timerImageExport", () => ({ exportSolveImage: vi.fn() }));

import { MetricDetailCard } from "./MetricDetailCard";

const entry = (over: Partial<SolveHistoryEntry>): SolveHistoryEntry => ({
  id: "x",
  createdAt: 1,
  elapsedMs: 9000,
  inspectionMs: 0,
  input: "R U F",
  inputKind: "scramble",
  moves: 3,
  penalty: "none",
  solution: "",
  note: "",
  tags: [],
  phaseSplits: [],
  eventId: "222",
  ...over,
});

function renderCard(item: SolveHistoryEntry) {
  return render(
    <LanguageProvider>
      <MetricDetailCard entry={item} showCubeNet={false} copied={false} onCopy={vi.fn()} onExpand={vi.fn()} onReplay={vi.fn()} />
    </LanguageProvider>
  );
}

afterEach(cleanup);

describe("nút phát lại ở mọi event", () => {
  it("2×2 có solution hợp lệ thì hiện nút phát lại", async () => {
    renderCard(entry({ solution: "F' U' R'" }));
    await waitFor(() => expect(screen.getByLabelText(/phát|play/i)).toBeTruthy());
  });

  it("chưa có solution hoặc solution chưa giải xong thì không có nút phát lại", async () => {
    renderCard(entry({ solution: "" }));
    expect(screen.queryByLabelText(/phát|play/i)).toBeNull();
    cleanup();
    renderCard(entry({ solution: "R" }));
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.queryByLabelText(/phát|play/i)).toBeNull();
  });
});
