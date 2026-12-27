import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Profile from "./Profile";

vi.mock("@/features/profile/components/ProfileHero", () => ({ ProfileHero: () => null }));
vi.mock("@/features/profile/components/ProfileTimerStats", () => ({ ProfileTimerStats: () => <div data-block="stats" /> }));
vi.mock("@/features/profile/components/ProfileProgressCard", () => ({ ProfileProgressCard: () => <div data-block="progress" /> }));
vi.mock("@/features/profile/components/ProfileStudySummary", () => ({ ProfileStudySummary: () => <div data-block="study" /> }));
vi.mock("@/features/profile/components/ProfileSyncCard", () => ({ ProfileSyncCard: () => <div data-block="sync" /> }));
vi.mock("@/features/awards", () => ({ AwardBadges: () => null }));
vi.mock("@/features/podium", () => ({ PodiumBadges: () => null }));
vi.mock("@/features/community", () => ({ FeedList: () => <div data-testid="profile-posts" /> }));
vi.mock("@/components/common/PhoneCollapse", () => ({ PhoneCollapse: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

const idle = { mutate: vi.fn(), isPending: false };
const data = vi.hoisted(() => ({
  wcaId: null as string | null,
  signedIn: true,
  mineQueries: vi.fn(),
  dashboardQueries: vi.fn(),
  profileQueries: vi.fn(),
}));
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: {
      me: { useQuery: () => ({ data: data.signedIn ? { id: 1, displayName: "An", goalMs: null, wcaId: data.wcaId } : null, isLoading: false }) },
      cloudState: { get: { useQuery: () => ({ data: undefined, isSuccess: false }) }, save: { useMutation: () => idle } },
      updateProfile: { useMutation: () => idle },
      avatar: { save: { useMutation: () => idle }, remove: { useMutation: () => idle } },
      changePassword: { useMutation: () => idle },
      deleteAccount: { useMutation: () => idle },
      wca: {
        profile: { useQuery: (_input: unknown, options: unknown) => { data.profileQueries(options); return { data: undefined, isLoading: false }; } },
        myCompetitions: { useQuery: (_input: unknown, options: unknown) => {
          data.mineQueries(options);
          return { data: { upcoming: [], past: { items: [], total: 0 } }, isLoading: false };
        } },
        oauthStatus: { useQuery: () => ({ data: undefined }) },
        startOAuth: { useMutation: () => idle },
        unlink: { useMutation: () => idle },
      },
    },
    social: {
      profile: { useQuery: () => { data.dashboardQueries(); return { data: { id: 1, limited: false, counts: { followers: 12, following: 7, friends: 5 } } }; } },
    },
  })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

const blocks = () => Array.from(document.querySelectorAll("[data-block]")).map(node => node.getAttribute("data-block"));
const renderProfile = () => {
  const { hook } = memoryLocation({ path: "/profile" });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Profile />
      </Router>
    </LanguageProvider>
  );
};

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/profile");
  data.wcaId = null;
  data.signedIn = true;
  data.mineQueries.mockClear();
  data.profileQueries.mockClear();
  data.dashboardQueries.mockClear();
  idle.mutate.mockClear();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Hồ sơ bố cục tùy chỉnh", () => {
  it("shows all four blocks by default", () => {
    renderProfile();
    expect(blocks()).toEqual(["stats", "progress", "study", "sync"]);
  });

  it("focus keeps only the stats", () => {
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ profile: { preset: "focus", overrides: {}, order: [] } }));
    renderProfile();
    expect(blocks()).toEqual(["stats"]);
  });

  it("follows the saved order and hidden blocks", () => {
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ profile: { preset: "balanced", overrides: { progress: false }, order: ["sync", "stats"] } }));
    renderProfile();
    expect(blocks()).toEqual(["sync", "stats", "study"]);
  });

  it("is also the community profile: follower counts and own posts", () => {
    const { getByText, getByTestId } = renderProfile();
    expect(getByText("12")).toBeInTheDocument();
    expect(getByText("5")).toBeInTheDocument();
    expect(getByTestId("profile-posts")).toBeInTheDocument();
  });
});

describe("direct My competitions navigation", () => {
  const renderLiveProfile = () => render(<LanguageProvider><Profile /></LanguageProvider>);
  const heading = () => screen.getByRole("heading", { name: "Giải của tôi", level: 1 });

  it("opens an unlinked signed-in visitor's exact view with an actionable prerequisite, without querying competitions", () => {
    localStorage.setItem("cfop-language", "en");
    window.history.replaceState(null, "", "/profile?view=competitions");
    renderLiveProfile();
    expect(screen.getByRole("heading", { name: "My competitions", level: 1 })).toHaveFocus();
    expect(screen.getByText("No WCA ID linked yet")).toBeInTheDocument();
    const action = screen.getByRole("link", { name: "Open profile to link your WCA ID" });
    expect(action).toHaveAttribute("href", "/profile");
    expect(data.mineQueries).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(data.dashboardQueries).not.toHaveBeenCalled();
    expect(idle.mutate).not.toHaveBeenCalled();
    fireEvent.click(action);
    expect(window.location.search).toBe("");
    expect(blocks()).toContain("stats");
  });

  it("opens, returns and reopens from a linked account's custom desktop layout even if the panel is hidden", () => {
    data.wcaId = "2020TEST01";
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(min-width: 64rem) and (pointer: fine)",
      media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    const layout = JSON.stringify({ profile: { desk: {
      columns: [{ span: 4, ids: ["account"] }, { span: 8, ids: ["stats", "progress", "study", "sync", "posts"] }],
      hidden: ["competitions"],
    } } });
    localStorage.setItem("cfop-layout-v1", layout);
    renderLiveProfile();
    expect(document.querySelector("[data-desk-layout]")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Giải của tôi" })).not.toBeInTheDocument();
    for (const destination of ["/profile?view=competitions", "/profile#wca-competitions", "/profile?view=competitions"]) {
      data.dashboardQueries.mockClear();
      data.mineQueries.mockClear();
      data.profileQueries.mockClear();
      act(() => window.history.pushState(null, "", destination));
      expect(heading()).toHaveFocus();
      expect(screen.getByText(/Sắp tới/)).toBeInTheDocument();
      expect(screen.getAllByRole("heading", { name: "Giải của tôi" })).toHaveLength(1);
      expect(data.mineQueries).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
      expect(data.profileQueries).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
      expect(data.dashboardQueries).not.toHaveBeenCalled();
      expect(document.querySelector("[data-desk-layout]")).toBeNull();
      expect(localStorage.getItem("cfop-layout-v1")).toBe(layout);
      fireEvent.click(screen.getByRole("link", { name: "Về hồ sơ" }));
      expect(window.location.search + window.location.hash).toBe("");
      expect(document.querySelector("[data-desk-layout]")).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Giải của tôi" })).not.toBeInTheDocument();
      expect(localStorage.getItem("cfop-layout-v1")).toBe(layout);
    }
    expect(idle.mutate).not.toHaveBeenCalled();
  });

  it("does not expose competition data when a guest opens the direct link", () => {
    data.signedIn = false;
    window.history.replaceState(null, "", "/profile?view=competitions");
    renderLiveProfile();
    expect(heading()).toBeInTheDocument();
    expect(screen.getByText("Đăng nhập để xem giải của bạn")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeInTheDocument();
    expect(data.mineQueries).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(data.dashboardQueries).not.toHaveBeenCalled();
  });
});
