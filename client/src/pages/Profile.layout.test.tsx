import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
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
vi.mock("@/components/common/PhoneCollapse", () => ({ PhoneCollapse: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

const idle = { mutate: vi.fn(), isPending: false };
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: {
      me: { useQuery: () => ({ data: { id: 1, displayName: "An", goalMs: null, wcaId: null }, isLoading: false }) },
      cloudState: { get: { useQuery: () => ({ data: undefined, isSuccess: false }) }, save: { useMutation: () => idle } },
      updateProfile: { useMutation: () => idle },
      avatar: { save: { useMutation: () => idle }, remove: { useMutation: () => idle } },
      changePassword: { useMutation: () => idle },
      deleteAccount: { useMutation: () => idle },
      wca: {
        profile: { useQuery: () => ({ data: undefined, isLoading: false }) },
        oauthStatus: { useQuery: () => ({ data: undefined }) },
        startOAuth: { useMutation: () => idle },
        unlink: { useMutation: () => idle },
      },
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

beforeEach(() => localStorage.clear());
afterEach(cleanup);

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
});
