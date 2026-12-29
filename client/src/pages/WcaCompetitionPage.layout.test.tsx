import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import WcaCompetitionPage from "./WcaCompetitionPage";

vi.mock("@/features/wca/components/CompetitionExplorer", async importOriginal => ({
  ...(await importOriginal<typeof import("@/features/wca/components/CompetitionExplorer")>()),
  CompetitionExplorer: ({ sections }: { sections: string[] }) => <div data-testid="explorer">{sections.join(",")}</div>,
}));
vi.mock("@/features/wca/components/CompetitionHero", () => ({ CompetitionHero: () => <h1>hero</h1>, CompetitionFacts: () => null, isCompactHero: () => false }));
vi.mock("@/features/wca/components/MyCompetitionDetail", () => ({
  Counts: () => null,
  Links: () => <div>links-card</div>,
  Policies: () => null,
  Results: () => null,
  Team: () => <div>team-card</div>,
}));
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    wca: { competitionInfo: { useQuery: () => ({ data: { id: "Test2027", startDate: "2099-01-01", eventIds: ["333"] }, isLoading: false, isError: false }) } },
    cfopAccount: {
      wca: {
        profile: { useQuery: () => ({ data: undefined }) },
        competitionDetail: { useQuery: () => ({ data: undefined }) },
      },
    },
  })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

function renderPage() {
  const { hook } = memoryLocation({ path: "/wca/competitions/Test2027" });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <WcaCompetitionPage />
      </Router>
    </LanguageProvider>
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("trang chi tiết giải: bố cục tùy chỉnh", () => {
  it("shows every tab and the right column by default", () => {
    renderPage();
    expect(screen.getByTestId("explorer")).toHaveTextContent("info,results,psych,forecast,schedule,rounds,scrambles");
    expect(screen.getByText("team-card")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Thảo luận cộng đồng|Community discussion/ })).toHaveAttribute("href", "/community/tag/wca_c__test2027");
  });

  it("applies the saved tab order, hidden tabs and hidden column", () => {
    localStorage.setItem(
      "cfop-layout-v1",
      JSON.stringify({ "wca-competition": { preset: "balanced", overrides: { psych: false, sidebar: false }, order: ["scrambles", "results"] } })
    );
    renderPage();
    expect(screen.getByTestId("explorer")).toHaveTextContent("scrambles,results,info,forecast,schedule,rounds");
    expect(screen.queryByText("team-card")).toBeNull();
  });

  it("opens the layout sheet and hides a tab", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^(Bố cục trang giải|Competition page layout)$/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^(Bố cục|Layout)/ }));
    fireEvent.click(await screen.findByRole("switch", { name: /Psych sheet/ }));
    expect(screen.getByTestId("explorer")).toHaveTextContent("info,results,forecast,schedule,rounds,scrambles");
  });

  it("keeps at least one tab on", async () => {
    localStorage.setItem(
      "cfop-layout-v1",
      JSON.stringify({ "wca-competition": { preset: "balanced", overrides: { info: false, results: false, psych: false, schedule: false, rounds: false, forecast: false }, order: [] } })
    );
    renderPage();
    expect(screen.getByTestId("explorer")).toHaveTextContent(/^scrambles$/);
    fireEvent.click(screen.getByRole("button", { name: /^(Bố cục trang giải|Competition page layout)$/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^(Bố cục|Layout)/ }));
    fireEvent.click(await screen.findByRole("switch", { name: /Scramble/ }));
    expect(screen.getByTestId("explorer")).toHaveTextContent(/^scrambles$/);
  });
});
