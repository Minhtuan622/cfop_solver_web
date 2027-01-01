import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import Daily from "./Daily";

vi.mock("@/components/common/SolveTimer", () => ({ SolveTimer: () => <div>timer</div> }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: () => null }));
const mocks = vi.hoisted(() => ({ signedIn: false, events: [] as unknown[], todayLoading: false, talk: undefined as unknown, submit: vi.fn(), submitOptions: null as null | { onSuccess: (result: unknown, variables: unknown) => Promise<void> } }));
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: mocks.signedIn ? { id: 7, displayName: "Nam" } : undefined }) } },
    daily: {
      today: { useQuery: () => ({ data: mocks.todayLoading ? undefined : { dateKey: "2026-12-08", events: mocks.events }, isLoading: mocks.todayLoading }) },
      scramble: { useQuery: () => ({ data: { scramble: "R U", eventId: "333" }, isLoading: false }) },
      leaderboard: { useQuery: () => ({ data: { top: [], total: 0, myRank: null }, isLoading: false, isError: false }) },
      me: { useQuery: () => ({ data: undefined }) },
      pastScramble: { useQuery: () => ({ data: { dateKey: "2026-12-07", scramble: "F2 B2 L" }, isLoading: false }) },
      talk: { useQuery: () => ({ data: mocks.talk, isPending: false, isError: false }) },
      talkSend: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      talkRemove: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      submit: { useMutation: (options: NonNullable<typeof mocks.submitOptions>) => { mocks.submitOptions = options; return { mutate: mocks.submit, isPending: false }; } },
    },
    feed: { create: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }) } },
    groups: { mine: { useQuery: () => ({ data: undefined }) } },
  })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
beforeEach(() => {
  localStorage.clear();
  mocks.signedIn = false;
  mocks.events = [];
  mocks.todayLoading = false;
  mocks.talk = undefined;
});
afterEach(cleanup);

const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ daily: value }));
const streak = () => screen.queryByRole("region", { name: translate("vi", "daily.streak") });
const board = () => screen.queryByRole("combobox", { name: translate("vi", "daily.period") });

describe("Daily bố cục tùy chỉnh", () => {
  it("shows the streak and the leaderboard by default", () => {
    render(<Daily />);
    expect(streak()).toBeTruthy();
    expect(board()).toBeTruthy();
  });

  it("hides the streak when switched off", () => {
    setLayout({ preset: "balanced", overrides: { streak: false } });
    render(<Daily />);
    expect(streak()).toBeNull();
    expect(board()).toBeTruthy();
  });

  it("hides the leaderboard when switched off", () => {
    setLayout({ preset: "balanced", overrides: { board: false } });
    render(<Daily />);
    expect(board()).toBeNull();
    expect(streak()).toBeTruthy();
  });

  it("xem lại ngày trước: hiện scramble ngày đó và chỗ luyện lại, kèm đếm ngược thử thách mới", async () => {
    const user = userEvent.setup();
    render(<Daily />);
    expect(screen.getByText(/Thử thách mới sau \d+:\d{2}:\d{2}/)).toBeInTheDocument();
    expect(screen.queryByText("F2 B2 L")).toBeNull();
    const days = screen.getByRole("combobox", { name: translate("vi", "daily.pickDay") });
    await user.click(days);
    await user.click(screen.getByRole("option", { name: translate("vi", "daily.dayYesterday", { date: "07/12" }) }));
    expect(screen.getByText("F2 B2 L")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: translate("vi", "daily.practicePast") })).toHaveAttribute("href", expect.stringContaining("/"));
    expect(screen.getAllByText(translate("vi", "daily.leaderboardPast", { date: "07/12" })).length).toBeGreaterThan(0);
  });
});

describe("Daily lượt chưa nộp và nội dung đã giải", () => {
  it("mở lại trang vẫn còn kết quả chưa nộp, không được giải lại", () => {
    mocks.signedIn = true;
    localStorage.setItem("cfop-daily-pending:7:2026-12-08:333", JSON.stringify({ elapsedMs: 12_340, inspectionMs: 0, automaticPenalty: "none", penalty: "none" }));
    render(<Daily />);
    expect(screen.getByRole("button", { name: translate("vi", "daily.submit") })).toBeInTheDocument();
    expect(screen.queryByText("timer")).toBeNull();
  });

  it("đánh dấu nội dung đã giải và đếm số đã giải hôm nay", () => {
    mocks.signedIn = true;
    mocks.events = [{ eventId: "333", mine: { elapsedMs: 12_340, penalty: "none" } }];
    render(<Daily />);
    expect(screen.getByText(translate("vi", "daily.doneToday", { done: 1, total: 13 }))).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: translate("vi", "daily.events") })).toHaveTextContent("✓");
    expect(screen.getByRole("button", { name: translate("vi", "daily.copyShort") })).toBeInTheDocument();
  });
});

describe("Daily nội dung đã chọn", () => {
  it("mở lại đúng nội dung lần trước", () => {
    localStorage.setItem("cfop-daily-event", "222");
    mocks.signedIn = true;
    mocks.events = [{ eventId: "222", mine: { elapsedMs: 3_210, penalty: "none" } }];
    render(<Daily />);
    expect(screen.getByRole("button", { name: translate("vi", "daily.copyShort") })).toBeInTheDocument();
  });
});

describe("Daily khi chưa tải xong", () => {
  it("chưa hiện đồng hồ khi chưa biết ngày, để lượt giải không bị mất", () => {
    mocks.signedIn = true;
    mocks.todayLoading = true;
    render(<Daily />);
    expect(screen.queryByText("timer")).toBeNull();
  });
});

describe("Daily qua nửa đêm", () => {
  it("vẫn hiện lượt đã giải tối hôm trước trong lúc còn hạn nộp", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-07T17:05:00Z"), shouldAdvanceTime: true });
    mocks.signedIn = true;
    localStorage.setItem("cfop-daily-pending:7:2026-12-07:333", JSON.stringify({ elapsedMs: 12340, inspectionMs: 0, automaticPenalty: "none", penalty: "none" }));
    render(<Daily />);
    // Lượt lưu từ bản cũ không ghi ngày vẫn phải nộp cho ngày của nó.
    screen.getByRole("button", { name: translate("vi", "daily.submit") }).click();
    expect(mocks.submit.mock.calls[0]?.[0]).toMatchObject({ dateKey: "2026-12-07", elapsedMs: 12340 });
    vi.useRealTimers();
  });

  it("hôm nay đã nộp rồi thì lượt tối hôm trước chưa gửi vẫn còn đường nộp", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-07T17:05:00Z"), shouldAdvanceTime: true });
    mocks.signedIn = true;
    mocks.submit.mockClear();
    mocks.events = [{ eventId: "333", mine: { elapsedMs: 9870, penalty: "none" } }];
    localStorage.setItem("cfop-daily-pending:7:2026-12-07:333", JSON.stringify({ elapsedMs: 12340, inspectionMs: 0, automaticPenalty: "none", penalty: "none" }));
    render(<Daily />);
    screen.getByRole("button", { name: translate("vi", "daily.submit") }).click();
    expect(mocks.submit.mock.calls[0]?.[0]).toMatchObject({ dateKey: "2026-12-07", elapsedMs: 12340 });
    vi.useRealTimers();
  });
});

describe("Daily đổi nội dung khi đang nộp", () => {
  it("nộp xong chỉ xóa đúng lượt đã gửi, lượt của nội dung đang xem còn nguyên", async () => {
    const user = userEvent.setup();
    mocks.signedIn = true;
    mocks.submit.mockClear();
    const draft = JSON.stringify({ elapsedMs: 12_340, inspectionMs: 0, automaticPenalty: "none", penalty: "none" });
    localStorage.setItem("cfop-daily-pending:7:2026-12-08:333", draft);
    localStorage.setItem("cfop-daily-pending:7:2026-12-08:222", draft);
    render(<Daily />);
    await user.click(screen.getByRole("button", { name: translate("vi", "daily.submit") }));
    const variables = mocks.submit.mock.calls[0]![0];
    await user.click(screen.getByRole("combobox", { name: translate("vi", "daily.events") }));
    await user.click(screen.getByRole("option", { name: /^2[x×]2/ }));
    await act(() => mocks.submitOptions!.onSuccess({}, variables));
    expect(localStorage.getItem("cfop-daily-pending:7:2026-12-08:333")).toBeNull();
    expect(localStorage.getItem("cfop-daily-pending:7:2026-12-08:222")).not.toBeNull();
    expect(screen.getByRole("button", { name: translate("vi", "daily.submit") })).toBeInTheDocument();
  });
});

describe("Daily bàn về scramble hôm nay", () => {
  it("chưa nộp thì chỉ thấy một dòng mời kèm số câu, chưa có ô viết", () => {
    mocks.signedIn = true;
    mocks.talk = { locked: true, total: 3, comments: [] };
    render(<Daily />);
    expect(screen.getByText(translate("vi", "daily.talk.teaserCount", { count: 3 }))).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: translate("vi", "daily.talk.placeholder") })).toBeNull();
  });

  it("nộp rồi thì đọc và viết được", () => {
    mocks.signedIn = true;
    mocks.events = [{ eventId: "333", mine: { elapsedMs: 9_500, penalty: "none" } }];
    mocks.talk = { locked: false, total: 1, comments: [{ id: 1, accountId: 8, displayName: "Lan", avatarUrl: "", content: "Cross 6 bước", createdAt: new Date(), elapsedMs: 11_000, penalty: "none", mine: false }] };
    render(<Daily />);
    expect(screen.getByText("Cross 6 bước")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: translate("vi", "daily.talk.placeholder") })).toBeInTheDocument();
  });
});
