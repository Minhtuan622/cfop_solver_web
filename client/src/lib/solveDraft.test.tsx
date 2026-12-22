// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useSolveDraft } from "./useSolveDraft";

const draft = { elapsedMs: 12_340, inspectionMs: 3_000, automaticPenalty: "none" as const, penalty: "+2" as const };

beforeEach(() => localStorage.clear());

describe("useSolveDraft", () => {
  it("giữ lượt chưa nộp theo từng khoá, kể cả khi mở lại trang", () => {
    const first = renderHook(({ id }) => useSolveDraft(id), { initialProps: { id: "a" } });
    act(() => first.result.current[1](draft));
    first.rerender({ id: "b" });
    expect(first.result.current[0]).toBeNull();
    first.rerender({ id: "a" });
    expect(first.result.current[0]).toEqual(draft);
    first.unmount();
    expect(renderHook(() => useSolveDraft("a")).result.current[0]).toEqual(draft);
  });

  it("xoá đúng khoá được chỉ định và bỏ qua dữ liệu hỏng", () => {
    localStorage.setItem("hong", "{not json");
    const hook = renderHook(() => useSolveDraft("hong"));
    expect(hook.result.current[0]).toBeNull();
    act(() => hook.result.current[1](draft, "khac"));
    act(() => hook.result.current[1](null, "khac"));
    expect(localStorage.getItem("khac")).toBeNull();
  });
});
