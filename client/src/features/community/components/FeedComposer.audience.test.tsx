import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FeedComposer } from "./FeedList";
import { FeedSolveCard } from "./FeedSolve";
import { addSolveHistory } from "@/lib/solveHistory";
import { parseReplayLink } from "@/lib/replayLink";
import { sessionToHistoryEntry } from "@/features/video-analysis/lib/historyAdapter";
import { EMPTY_SESSION } from "@/features/video-analysis/lib/manualSession";
import { parseFeedAchievement } from "@shared/feed";

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), privacy: vi.fn(), pending: false, options: undefined as undefined | { onSuccess?: () => void } }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  cfopAccount: { me: { useQuery: () => ({ data: { id: 7, displayName: "Fixture" } }) } },
  social: { privacy: { useQuery: mocks.privacy } },
  feed: {
    create: { useMutation: (options: { onSuccess?: () => void }) => { mocks.options = options; return { mutate: mocks.mutate, isPending: mocks.pending }; } },
    tagSuggest: { useQuery: () => ({ data: [] }) },
    mentionCandidates: { useQuery: () => ({ data: [] }) },
  },
  chat: { mentionCandidates: { useQuery: () => ({ data: [] }) } },
}));
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

const show = (props: Parameters<typeof FeedComposer>[0] = {}) => render(<LanguageProvider><FeedComposer {...props} /></LanguageProvider>);
const field = () => screen.getByRole("textbox", { name: "Viết bài mới" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  localStorage.clear();
  localStorage.setItem("cfop-language", "vi");
  mocks.privacy.mockReturnValue({ data: undefined });
});
afterEach(cleanup);

describe("bài đang soạn đi đâu", () => {
  it.each([
    [{ activityVisibility: "everyone", isPrivate: false }, "Mọi người xem được."],
    [{ activityVisibility: "everyone", isPrivate: true }, "Bạn bè và người theo dõi đã duyệt xem được."],
    [{ activityVisibility: "friends", isPrivate: false }, "Chỉ bạn bè xem được."],
    [{ activityVisibility: "nobody", isPrivate: false }, "Chỉ mình bạn xem được."],
    [undefined, "Người xem theo cài đặt Riêng tư."],
  ])("trang cá nhân theo quyền riêng tư %#", (data, text) => {
    mocks.privacy.mockReturnValue({ data });
    show();
    expect(screen.queryByText(new RegExp(text))).toBeNull();
    fireEvent.focus(field());
    expect(screen.getByText(new RegExp(text))).toHaveTextContent("Đăng lên trang của bạn.");
    expect(screen.getByRole("link", { name: /Đổi người xem bài/ })).toHaveAttribute("href", "/settings?group=privacy");
  });

  it("nhóm ghi tên nhóm và ai đọc được", () => {
    show({ groupId: 5, group: { name: "CLB Test", joinPolicy: "invite" } });
    fireEvent.focus(field());
    expect(screen.getByText("Đăng vào nhóm CLB Test. Chỉ thành viên đọc được.")).toBeInTheDocument();
  });
});

describe("nháp bài viết", () => {
  it("rời trang ngay sau khi gõ vẫn giữ chữ cuối, đúng nơi đang viết", () => {
    const view = show({ groupId: 5, group: { name: "CLB", joinPolicy: "open" } });
    fireEvent.change(field(), { target: { value: "đang gõ dở" } });
    view.unmount();
    show();
    expect(field()).toHaveValue("");
    cleanup();
    show({ groupId: 5, group: { name: "CLB", joinPolicy: "open" } });
    expect(field()).toHaveValue("đang gõ dở");
  });

  it("bài gửi xong sau khi đã rời trang thì không còn nháp", () => {
    const view = show();
    fireEvent.change(field(), { target: { value: "xong" } });
    fireEvent.submit(field().closest("form")!);
    expect(mocks.mutate).toHaveBeenCalledOnce();
    const { onSuccess } = mocks.options!;
    view.unmount();
    onSuccess!();
    show();
    expect(field()).toHaveValue("");
  });

  it("đang gửi thì không gửi lần nữa", () => {
    mocks.pending = true;
    localStorage.setItem("cfop-feed-draft:7:home", JSON.stringify({ text: "một lần", mentions: [] }));
    show();
    fireEvent.submit(field().closest("form")!);
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});

describe("chia sẻ lượt giải qua cộng đồng", () => {
  it("retains marked time and frame from a real video adapter through composer and recipient replay", () => {
    const video = sessionToHistoryEntry({
      ...EMPTY_SESSION,
      scramble: "R U", inspection: "", startMs: 0, endMs: 1800,
      moves: [
        { move: "U'", startMs: 100, endMs: 100, confidence: 1 },
        { move: "M", startMs: 400, endMs: 400, confidence: 1 },
        { move: "M'", startMs: 600, endMs: 600, confidence: 1 },
        { move: "R'", startMs: 800, endMs: 800, confidence: 1 },
      ],
    })!;
    expect(video).toMatchObject({ source: "video", elapsedMs: 1800, moves: 6, solution: "U' R L' R' L R'" });
    expect(video.phaseSplits.length).toBeGreaterThan(0);
    addSolveHistory({ ...video, penalty: "+2" });
    const view = show();
    fireEvent.focus(field());
    fireEvent.click(screen.getByRole("button", { name: "Gắn lần giải" }));
    const pickerRow = screen.getByRole("button", { name: /Bản dựng video/ });
    expect(pickerRow).toHaveTextContent("Thời gian đã đánh dấu");
    fireEvent.click(pickerRow);
    expect(screen.getByText("6 nước quy đổi")).toBeVisible();
    expect(screen.getByText("3.80+")).toBeVisible();
    expect(screen.getByText(/Thời gian đã đánh dấu.*1.80/)).toBeVisible();
    expect(screen.queryByText("PLL", { exact: true })).toBeNull();
    fireEvent.submit(field().closest("form")!);
    const payload = mocks.mutate.mock.calls[0]![0].solve;
    expect(payload).toEqual({ eventId: "333", elapsedMs: 1800, penalty: "+2", scramble: "R U",
      source: "video", solution: "U' R L' R' L R'", moves: 6, splits: [] });
    view.unmount();
    const parsed = parseFeedAchievement("solve", JSON.parse(JSON.stringify(payload)));
    expect(parsed.kind).toBe("solve");
    if (parsed.kind !== "solve") throw new Error("Missing solve");
    render(<LanguageProvider><FeedSolveCard solve={parsed} /></LanguageProvider>);
    expect(screen.getByText("6 nước quy đổi")).toBeVisible();
    expect(screen.getByText("3.80+")).toBeVisible();
    expect(screen.getByText(/Thời gian đã đánh dấu.*1.80/)).toBeVisible();
    expect(screen.queryByText("PLL", { exact: true })).toBeNull();
    expect(screen.queryByText("TPS", { exact: true })).toBeNull();
    const href = screen.getByRole("link", { name: "Xem lại 3D" }).getAttribute("href")!;
    expect(parseReplayLink(new URL(href, "http://localhost").search)).toMatchObject({
      frame: "wca", source: "video", eventId: "333", scramble: "R U", solution: "U' R L' R' L R'", elapsedMs: 1800, penalty: "+2",
    });
  });

  it("retains smart cube WCA frame and measured splits while an ordinary legacy post stays unchanged", () => {
    const smart = addSolveHistory({ source: "smartcube", elapsedMs: 2500, inspectionMs: 0,
      eventId: "333", input: "R U", inputKind: "scramble", moves: 2, solution: "U' R'",
      phaseSplits: [{ phase: "PLL", markedAtMs: 2300, elapsedMs: 2300 }] });
    const view = show();
    fireEvent.focus(field());
    fireEvent.click(screen.getByRole("button", { name: "Gắn lần giải" }));
    fireEvent.click(screen.getByRole("button", { name: /Khối thông minh/ }));
    expect(screen.getByText("PLL", { exact: true })).toBeVisible();
    fireEvent.submit(field().closest("form")!);
    const payload = mocks.mutate.mock.calls[0]![0].solve;
    expect(payload).toEqual({ eventId: "333", elapsedMs: 2500, penalty: "none", scramble: smart.input,
      source: "smartcube", solution: smart.solution, moves: 2, splits: [{ phase: "PLL", ms: 2300 }] });
    view.unmount();
    const parsed = parseFeedAchievement("solve", JSON.parse(JSON.stringify(payload)));
    if (parsed.kind !== "solve") throw new Error("Missing solve");
    const card = render(<LanguageProvider><FeedSolveCard solve={parsed} /></LanguageProvider>);
    expect(screen.getByText("PLL", { exact: true })).toBeVisible();
    const actual = parseReplayLink(new URL(screen.getByRole("link", { name: "Xem lại 3D" }).getAttribute("href")!, "http://localhost").search);
    expect(actual?.frame).toBe("wca");
    expect(actual?.source).toBeUndefined();
    card.unmount();
    const { source: _source, ...legacy } = payload;
    const old = parseFeedAchievement("solve", legacy);
    expect(old).toEqual({ kind: "solve", ...legacy });
    if (old.kind !== "solve") throw new Error("Missing legacy solve");
    render(<LanguageProvider><FeedSolveCard solve={old} /></LanguageProvider>);
    expect(screen.getByText("PLL", { exact: true })).toBeVisible();
    expect(screen.queryByText(/Khối thông minh|Bản dựng video/)).toBeNull();
    const oldLink = parseReplayLink(new URL(screen.getByRole("link", { name: "Xem lại 3D" }).getAttribute("href")!, "http://localhost").search);
    expect(oldLink?.frame).toBeNull();
    expect(oldLink?.source).toBeUndefined();
  });
});
