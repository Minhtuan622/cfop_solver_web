// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickOption } from "@/test/pickView";
import { weeklyReviewSchedule } from "@/lib/caseStudy";
import { StudySchedulePanel } from "./StudySchedulePanel";

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: (key: string) => key }),
}));

afterEach(cleanup);

const now = new Date(2026, 11, 22, 12);
const records = { "pll:Aa": { key: "pll:Aa", attempts: 1, dueAt: now.getTime() } as never };

describe("lịch ôn", () => {
  it("bấm vào ngày có hạn để xem và mở case", () => {
    const onPickCase = vi.fn();
    const onDailyGoalChange = vi.fn();
    render(
      <StudySchedulePanel
        schedule={weeklyReviewSchedule(records, now)}
        totalDue={1}
        weakCaseCount={0}
        onReviewWeakest={() => {}}
        celebration={false}
        onDismissCelebration={() => {}}
        dailyGoal={10}
        onDailyGoalChange={onDailyGoalChange}
        caseName={() => "Aa perm"}
        onPickCase={onPickCase}
      />
    );
    fireEvent.click(screen.getAllByRole("button", { expanded: false }).find(item => !(item as HTMLButtonElement).disabled)!);
    fireEvent.click(screen.getByRole("button", { name: "Aa perm" }));
    expect(onPickCase).toHaveBeenCalledWith("pll:Aa");
    pickOption("study.dailyGoalPick", "20");
    expect(onDailyGoalChange).toHaveBeenCalledWith(20);
  });
});
