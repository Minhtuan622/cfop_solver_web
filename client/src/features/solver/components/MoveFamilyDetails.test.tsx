// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { heldMove } from "@/lib/scrambleOrientation";
import { multiSlotOutcomeFixture } from "../lib/multiSlotOutcome.fixture";
import { profileFixture } from "../lib/moveFamilyProfile.fixture";
import { sameOpeningFixture } from "../lib/sameOpeningCandidate.fixture";
import { SolutionComparison } from "./SolutionComparison";
import { UserSolutionComparison } from "./UserSolutionComparison";

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return { useLanguage: () => ({ language: "en", t: (key: string, params?: Record<string, string | number>) => translate("en", key, params) }) };
});
afterEach(cleanup);

describe("Move family details inside existing comparisons", () => {
  it("shows held candidate counts on disclosure without switching candidate", () => {
    const reference = profileFixture(); const follow = vi.fn();
    const alternative = structuredClone(reference);
    render(<SolutionComparison original={reference} alternative={alternative} current={reference} crossColor="L" loading={false} slow={false} error="" onCompare={vi.fn()} onCancel={vi.fn()} onFollow={follow} />);
    const summary = screen.getByText("Move-family details");
    fireEvent.click(summary);
    expect(summary.parentElement?.hasAttribute("open")).toBe(true);
    expect(within(summary.parentElement!).getAllByText(/Wide: 1 · Slice: 2 · 180°: 4 · Rotations: 2/)).toHaveLength(2);
    expect(follow).not.toHaveBeenCalled();
  });
  it("offers a separate explicit same-opening action, keeps cancel available with another candidate, and follows only by choice", () => {
    const reference = profileFixture(), alternative = structuredClone(reference), sameOpening = structuredClone(reference);
    const follow = vi.fn(), compare = vi.fn(), compareSame = vi.fn(), cancel = vi.fn();
    const props = { original: reference, alternative, current: reference, crossColor: "L" as const, slow: false, error: "", onCompare: compare, onCompareSameOpening: compareSame, onCancel: cancel, onFollow: follow };
    const { rerender } = render(<SolutionComparison {...props} loading={false} canCompareSameOpening />);
    fireEvent.click(screen.getByRole("button", { name: "Find alternative: different F2L order" }));
    expect(compareSame).toHaveBeenCalledTimes(1);
    expect(compare).not.toHaveBeenCalled();
    rerender(<SolutionComparison {...props} loading={true} canCompareSameOpening={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(cancel).toHaveBeenCalledTimes(1);
    rerender(<SolutionComparison {...props} loading={false} sameOpening={sameOpening} canCompareSameOpening={false} />);
    expect(screen.queryByRole("button", { name: "Find alternative: different F2L order" })).toBeNull();
    expect(follow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Follow: Same opening, different F2L order" }));
    expect(follow).toHaveBeenCalledWith(sameOpening);
  });
  it("states signed counts in English but withholds the phase difference if either milestone is missing", () => {
    const original = sameOpeningFixture("D"), alternative = sameOpeningFixture("D", true);
    const missing = structuredClone(alternative);
    for (const phase of missing.phases) if (phase.name.startsWith("f2l_")) phase.name = "unknown";
    for (const step of missing.trace) if (step.phase.startsWith("f2l_")) step.phase = "unknown";
    const props = { original, current: original, crossColor: "D" as const, loading: false, slow: false, error: "", onCompare: vi.fn(), onCancel: vi.fn(), onFollow: vi.fn() };
    const { rerender } = render(<SolutionComparison {...props} alternative={alternative} />);
    const card = () => within(screen.getByRole("heading", { name: "Alternative" }).closest("article")!);
    expect(card().getByText("Compared with original: −6 turns · 0 cube rotations · Through F2L: −6 · after F2L: 0")).toBeTruthy();
    rerender(<SolutionComparison {...props} alternative={missing} />);
    expect(card().getByText("Compared with original: −6 turns · 0 cube rotations")).toBeTruthy();
    expect(card().queryByText(/Through F2L:/)).toBeNull();
  });
  it("shows only replay-verified multi-slot evidence in the existing comparison details", () => {
    const original = multiSlotOutcomeFixture("L", true);
    const invalid = structuredClone(original); invalid.trace.at(-1)!.state = "invalid";
    render(<SolutionComparison original={original} alternative={invalid} current={original} crossColor="L" loading={false} slow={false} error="" onCompare={vi.fn()} onCancel={vi.fn()} onFollow={vi.fn()} />);
    const summary = screen.getByText("Move-family details");
    fireEvent.click(summary);
    expect(within(summary.parentElement!).getAllByText("F2L FL: multiple newly completed pairs (FR, FL)")).toHaveLength(1);
    expect(within(summary.parentElement!).getByText(/does not identify a technique or solver intent/)).toBeTruthy();
  });
  it("shows profiles only after valid same-state user replay and clears on changed input", () => {
    const reference = profileFixture();
    const held = reference.trace.map(step => heldMove(step.move, "L")).join(" ");
    render(<UserSolutionComparison reference={reference} initialState={reference.initial_state} crossColor="L" />);
    expect(screen.queryByText("Move-family details")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /enter your solution/i }));
    const textbox = screen.getByRole("textbox");
    fireEvent.change(textbox, { target: { value: held } });
    fireEvent.submit(textbox.closest("form")!);
    const summary = screen.getByText("Move-family details");
    fireEvent.click(summary);
    expect(within(summary.parentElement!).getAllByText(/Wide: 1 · Slice: 2 · 180°: 4 · Rotations: 2/)).toHaveLength(2);
    fireEvent.change(textbox, { target: { value: held + " R" } });
    fireEvent.submit(textbox.closest("form")!);
    expect(screen.queryByText("Move-family details")).toBeNull();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
