import type { KeyboardEvent } from "react";
import { describe, expect, it } from "vitest";
import { isImeKey } from "@/lib/imeKey";
import { readChatDraft, writeChatDraft } from "./chatDrafts";

describe("nháp trò chuyện", () => {
  it("tách theo cuộc trò chuyện và theo tài khoản, để trống thì xoá", () => {
    writeChatDraft(1, 10, { text: "chào Lan", mentions: [] });
    expect(readChatDraft(1, 10).text).toBe("chào Lan");
    expect(readChatDraft(1, 11).text).toBe("");
    expect(readChatDraft(2, 10).text).toBe("");
    expect(readChatDraft(null, 10).text).toBe("");
    writeChatDraft(1, 10, { text: "  ", mentions: [] });
    expect(readChatDraft(1, 10).text).toBe("");
  });
});

it("Enter chốt chữ của bộ gõ không tính là gửi, kể cả kiểu Safari", () => {
  const key = (nativeEvent: object) => ({ nativeEvent }) as KeyboardEvent;
  expect(isImeKey(key({ isComposing: true, keyCode: 13 }))).toBe(true);
  expect(isImeKey(key({ isComposing: false, keyCode: 229 }))).toBe(true);
  expect(isImeKey(key({ isComposing: false, keyCode: 13 }))).toBe(false);
});
