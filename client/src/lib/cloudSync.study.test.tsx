// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { useCaseStudyLane } from "@/features/case-study/useCaseStudyLane";
import { bldStudyStoreForTest, cfopRecord } from "./cloudSync.study.fixtures";
import { cfopLaneStore } from "@/features/cfop/lib/cfopStudy";
import { applyCfopCloudState, createCfopCloudState, mergeCfopCloudStates, parseCfopCloudState } from "./cloudSync";
import { readCfopCloudChangeAt } from "./cloudSyncSignal";

const wrapper = ({ children }: { children: ReactNode }) => <LanguageProvider>{children}</LanguageProvider>;

/** Trạng thái mà máy A đã đưa lên tài khoản: ba case đã ôn. */
function fromDeviceA() {
  cfopLaneStore.write({ records: { "oll:1": cfopRecord("1", 100), "oll:2": cfopRecord("2", 100), "oll:3": cfopRecord("3", 100) }, dailyGoal: 30 });
  cfopLaneStore.writeMasteredKeys(new Set(["oll:1"]));
  bldStudyStoreForTest.write();
  const cloud = parseCfopCloudState(JSON.parse(JSON.stringify(createCfopCloudState())));
  localStorage.clear();
  return cloud!;
}

describe("tiến độ ôn giữa hai máy", () => {
  beforeEach(() => localStorage.clear());

  it("đồng bộ cả tiến độ ôn CFOP và BLD sang máy mới", () => {
    const cloud = fromDeviceA();
    applyCfopCloudState(mergeCfopCloudStates(createCfopCloudState(), cloud));
    expect(Object.keys(cfopLaneStore.read().records)).toHaveLength(3);
    expect(cfopLaneStore.read().dailyGoal).toBe(30);
    expect(cfopLaneStore.readMasteredKeys()).toEqual(new Set(["oll:1"]));
    expect(bldStudyStoreForTest.count()).toBe(1);
  });

  it("chỉ mở trang ôn ở máy mới không tính là máy đó vừa đổi dữ liệu", () => {
    renderHook(() => useCaseStudyLane({ store: cfopLaneStore, catalog: [] }), { wrapper });
    expect(readCfopCloudChangeAt()).toBe(0);
  });

  it("gộp theo từng case, giữ lần ôn mới hơn", () => {
    const cloud = fromDeviceA();
    cfopLaneStore.write({ records: { "oll:1": cfopRecord("1", 500), "oll:9": cfopRecord("9", 500) }, dailyGoal: 12 });
    const merged = mergeCfopCloudStates(createCfopCloudState(), cloud);
    expect(Object.keys(merged.cfop!.study.records).sort()).toEqual(["oll:1", "oll:2", "oll:3", "oll:9"]);
    expect(merged.cfop!.study.records["oll:1"].lastReviewedAt).toBe(500);
  });

  it("trang ôn đang mở đọc lại sau khi đồng bộ, lần đổi sau không xoá tiến độ vừa kéo về", () => {
    const cloud = fromDeviceA();
    const { result } = renderHook(() => useCaseStudyLane({ store: cfopLaneStore, catalog: [] }), { wrapper });
    act(() => applyCfopCloudState(mergeCfopCloudStates(createCfopCloudState(), cloud)));
    act(() => result.current.setDailyGoal(40));
    expect(Object.keys(cfopLaneStore.read().records)).toHaveLength(3);
    expect(cfopLaneStore.readMasteredKeys()).toEqual(new Set(["oll:1"]));
  });
});
