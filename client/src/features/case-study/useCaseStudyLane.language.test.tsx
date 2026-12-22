import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { gradeRouxCase, importRouxStudy, readMasteredRouxCaseKeys, readRouxStudy, writeMasteredRouxCaseKeys, writeRouxStudy } from "@/features/roux/lib/rouxStudy";
import { rouxCatalogOf } from "@/features/roux/lib/rouxCatalog";
import { useCaseStudyLane } from "./useCaseStudyLane";

const store = {
  read: readRouxStudy,
  write: writeRouxStudy,
  readMasteredKeys: readMasteredRouxCaseKeys,
  writeMasteredKeys: writeMasteredRouxCaseKeys,
  grade: gradeRouxCase,
  importStudy: importRouxStudy,
};

describe("useCaseStudyLane", () => {
  it("đổi ngôn ngữ thì case đang mở đổi tên theo", () => {
    const vi = [...rouxCatalogOf("lse", "vi")];
    const en = [...rouxCatalogOf("lse", "en")];
    const target = vi.find(item => item.nameEn)!;
    const { result, rerender } = renderHook(({ catalog }) => useCaseStudyLane({ store, catalog, family: "lse" }), {
      initialProps: { catalog: vi },
    });
    act(() => result.current.catalogPanelProps.onSelect(target));
    expect(result.current.casePanelProps.activeCase?.name).toBe(target.name);
    rerender({ catalog: en });
    expect(result.current.casePanelProps.activeCase?.name).toBe(target.nameEn);
  });
});
