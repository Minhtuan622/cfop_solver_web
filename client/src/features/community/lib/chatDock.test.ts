import { afterEach, describe, expect, it } from "vitest";
import { CHAT_DOCK_MAX, CHAT_DOCK_MAX_OPEN, closeChat, dockChat, minimizeChat, openChat, resetChatDockForTest, useChatDock } from "./chatDock";
import { renderHook } from "@testing-library/react";

const windows = () => renderHook(() => useChatDock()).result.current.windows;

afterEach(() => resetChatDockForTest());

describe("cửa sổ chat nổi", () => {
  it("mở cuộc mới thì cửa sổ mở to cũ nhất thu nhỏ khi quá số cho phép", () => {
    for (let id = 1; id <= CHAT_DOCK_MAX_OPEN + 1; id++) openChat(id);
    const list = windows();
    expect(list.filter(entry => !entry.minimized)).toHaveLength(CHAT_DOCK_MAX_OPEN);
    expect(list[0]).toEqual({ conversationId: 1, minimized: true });
    expect(list.at(-1)).toEqual({ conversationId: CHAT_DOCK_MAX_OPEN + 1, minimized: false });
  });

  it("mở lại cuộc đang thu nhỏ thì đưa lên mới nhất và mở to", () => {
    openChat(1);
    openChat(2);
    minimizeChat(1);
    openChat(1);
    expect(windows()).toEqual([
      { conversationId: 2, minimized: false },
      { conversationId: 1, minimized: false },
    ]);
  });

  it("thêm dạng thu nhỏ không đổi cuộc đã có, đóng thì bỏ khỏi dock", () => {
    openChat(1);
    dockChat(1);
    dockChat(2);
    expect(windows()).toEqual([
      { conversationId: 1, minimized: false },
      { conversationId: 2, minimized: true },
    ]);
    closeChat(1);
    expect(windows()).toEqual([{ conversationId: 2, minimized: true }]);
  });

  it("giữ tối đa số cuộc trên dock và nhớ lại sau khi tải lại trang", () => {
    for (let id = 1; id <= CHAT_DOCK_MAX + 2; id++) openChat(id);
    expect(windows()).toHaveLength(CHAT_DOCK_MAX);
    expect(windows()[0]!.conversationId).toBe(3);
    expect(JSON.parse(localStorage.getItem("cfop-chat-dock") ?? "[]")).toHaveLength(CHAT_DOCK_MAX);
  });
});
