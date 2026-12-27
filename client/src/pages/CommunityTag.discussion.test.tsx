import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import CommunityTag from "./CommunityTag";

const mocks = vi.hoisted(() => ({ info: vi.fn(), account: vi.fn(), composer: vi.fn() }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  wca: { competitionInfo: { useQuery: mocks.info } },
  cfopAccount: { me: { useQuery: mocks.account } },
}));
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);
vi.mock("@/features/community", () => ({
  FeedComposer: (props: unknown) => { mocks.composer(props); return <div data-testid="composer" />; },
  FeedList: ({ source, signedIn }: { source: { tag: string }; signedIn: boolean }) => <div data-testid="feed">{source.tag}:{String(signedIn)}</div>,
}));

function open(tag: string) {
  const { hook } = memoryLocation({ path: `/community/tag/${tag}` });
  return render(<LanguageProvider><Router hook={hook}><CommunityTag /></Router></LanguageProvider>);
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  mocks.info.mockReturnValue({ data: { id: "Test2027" }, isPending: false, isError: false });
  mocks.account.mockReturnValue({ data: null, isPending: false });
});
afterEach(cleanup);

describe("WCA community discussion", () => {
  it("generic and invalid tags do not mount a competition lookup", () => {
    open("ordinary");
    expect(screen.getByTestId("feed")).toHaveTextContent("ordinary:false");
    expect(mocks.info).not.toHaveBeenCalled();
    cleanup();
    open("wca_c_bad_");
    expect(mocks.info).not.toHaveBeenCalled();
    expect(screen.queryByTestId("composer")).toBeNull();
  });
  it("confirmed canonical competition offers guest read and sign-in only", () => {
    open("wca_c__test2027");
    expect(mocks.info).toHaveBeenCalledWith({ id: "Test2027" }, expect.anything());
    expect(screen.getByText(/Thảo luận cộng đồng: Test2027|Community discussion: Test2027/)).toBeInTheDocument();
    expect(screen.getByTestId("feed")).toHaveTextContent("wca_c__test2027:false");
    expect(screen.getByRole("button", { name: /Đăng nhập để tham gia thảo luận|Sign in to join the discussion/ })).toBeInTheDocument();
    expect(screen.queryByTestId("composer")).toBeNull();
  });
  it("only signed-in confirmed topic mounts existing voluntary composer with exact tag", () => {
    mocks.account.mockReturnValue({ data: { id: 7 }, isPending: false });
    open("wca_c__test2027");
    expect(mocks.composer).toHaveBeenLastCalledWith({ topicTag: "wca_c__test2027", competitionId: "Test2027" });
    expect(screen.getByTestId("feed")).toHaveTextContent("wca_c__test2027:true");
  });
  it.each([
    { data: { id: "test2027" }, isPending: false, isError: false },
    { data: undefined, isPending: true, isError: false },
    { data: { id: "Test2027" }, isPending: false, isError: true },
  ])("mismatch/loading/error remains generic without composer", result => {
    mocks.info.mockReturnValue(result);
    mocks.account.mockReturnValue({ data: { id: 7 }, isPending: false });
    open("wca_c__test2027");
    expect(screen.getByText("#wca_c__test2027")).toBeInTheDocument();
    expect(screen.queryByTestId("composer")).toBeNull();
    expect(screen.getByTestId("feed")).toBeInTheDocument();
  });
});
