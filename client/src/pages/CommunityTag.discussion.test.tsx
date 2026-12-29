import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  it("while checking says so, keeps posts readable and does not offer posting", () => {
    mocks.info.mockReturnValue({ data: undefined, isPending: true, isError: false });
    mocks.account.mockReturnValue({ data: { id: 7 }, isPending: false });
    open("wca_c__test2027");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^(Thảo luận giải WCA|WCA competition discussion)$/);
    expect(screen.getByRole("status")).toHaveTextContent(/Đang kiểm tra giải|Checking the competition/);
    expect(screen.queryByTestId("composer")).toBeNull();
    expect(screen.getByTestId("feed")).toBeInTheDocument();
  });
  it("a failed check can be retried and is not presented as confirmed", () => {
    const refetch = vi.fn();
    mocks.info.mockReturnValue({ data: undefined, isPending: false, isError: true, error: { data: { code: "SERVICE_UNAVAILABLE" } }, refetch });
    mocks.account.mockReturnValue({ data: { id: 7 }, isPending: false });
    open("wca_c__test2027");
    expect(screen.queryByText(/Test2027/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Thử lại|Try again/ }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("composer")).toBeNull();
    expect(screen.getByTestId("feed")).toBeInTheDocument();
  });
  it.each([
    { data: { id: "test2027" }, isPending: false, isError: false },
    { data: undefined, isPending: false, isError: true, error: { data: { code: "NOT_FOUND" } } },
  ])("a mismatched or missing competition stays a generic hashtag", result => {
    mocks.info.mockReturnValue(result);
    mocks.account.mockReturnValue({ data: { id: 7 }, isPending: false });
    open("wca_c__test2027");
    expect(screen.getByText("#wca_c__test2027")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/Không có giải WCA nào khớp|No WCA competition matches/);
    expect(screen.queryByRole("button", { name: /Thử lại|Try again/ })).toBeNull();
    expect(screen.queryByTestId("composer")).toBeNull();
    expect(screen.getByTestId("feed")).toBeInTheDocument();
  });
});
