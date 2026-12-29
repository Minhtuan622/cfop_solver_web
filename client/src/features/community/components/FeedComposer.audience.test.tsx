import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FeedComposer } from "./FeedList";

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
