// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { readStateDraft, writeStateDraft } from "./stateDraft";

beforeEach(() => window.sessionStorage.clear());

it("giữ lại khối đang tô, bỏ qua dữ liệu không đủ 54 ô", () => {
  const state = "U".repeat(27) + "D".repeat(27);
  writeStateDraft(state);
  expect(readStateDraft()).toBe(state);
  writeStateDraft("UUU");
  expect(readStateDraft()).toBeNull();
});
