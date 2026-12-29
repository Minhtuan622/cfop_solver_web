import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { heldNotationResult, orientForCross, solutionSetupRotation } from "@/lib/scrambleOrientation";
import { isVerifiedOpeningCandidate, sameSolutionSequence, isReplayableSolution, solutionMeasures } from "./solutionComparison";
import { formatStepsText, LAST_LAYER_OPTIONS, OPENING_OPTIONS } from "./solverPresentation";

type Entry = { label: string; result: SolverResult | null };

/** User-initiated plain text export, without another solve or persisted format. */
export function comparisonClipboardText(entries: readonly Entry[], crossColor: CrossColor, language: "vi" | "en"): string | null {
  const original = entries[0]?.result;
  if (!original) return null;
  const lastLayer = LAST_LAYER_OPTIONS.find(option => option.value === original.last_layer?.requested)?.value;
  if (!lastLayer) return null;
  const valid: { label: string; result: SolverResult; held: SolverResult }[] = [];
  for (const entry of entries) {
    const result = entry.result;
    if (!result) continue;
    try {
      const requested = OPENING_OPTIONS.find(option => option.value === result.opening?.requested)?.value;
      if (!requested || !isVerifiedOpeningCandidate(result, original.initial_state, crossColor, requested, {
        openingFindResult: result.opening.achieved === "none", lastLayer,
      })) {
        if (result === original) return null;
        continue;
      }
      if (valid.some(previous => sameSolutionSequence(previous.result, result))) continue;
      const held = heldNotationResult(result, crossColor);
      const orient = (state: string) => orientForCross(state, crossColor);
      const replay = {
        ...held, initial_state: orient(held.initial_state), final_state: orient(held.final_state),
        phases: held.phases.map(phase => ({ ...phase, state_after: orient(phase.state_after) })),
        trace: held.trace.map(step => ({ ...step, state: orient(step.state) })),
      };
      if (!isReplayableSolution(replay, replay.initial_state)) {
        if (result === original) return null;
        continue;
      }
      valid.push({ label: entry.label, result, held });
    } catch {
      if (result === original) return null;
    }
  }
  if (valid.length < 2) return null;
  const vi = language === "vi", rotation = solutionSetupRotation(crossColor);
  const lines = [
    vi ? "CFOP Solver Studio — So sánh lời giải đã kiểm chứng" : "CFOP Solver Studio — Verified solution comparison",
    (vi ? "Trạng thái đầu (URFDLB, khung gốc): " : "Initial state (URFDLB, studio frame): ") + original.initial_state,
    (vi ? "Màu Cross: " : "Cross colour: ") + crossColor,
    (vi ? "Xoay chuẩn bị: " : "Setup rotation: ") + (rotation || (vi ? "Không" : "None")),
    vi
      ? "Ký hiệu theo cách cầm Cross xuống D. Số nước không tính lượt xoay cả khối; không phải số đo tốc độ. Dòng Toàn bộ đếm cả ký hiệu xoay khối."
      : "Notation is in the Cross-down hold. Turn counts exclude cube rotations; they do not measure speed. Full solution counts all notation tokens, including rotations.",
  ];
  for (const { label, result, held } of valid) {
    const m = solutionMeasures(result);
    lines.push("", label,
      (vi ? "Mở đầu yêu cầu / đạt: " : "Requested / achieved opening: ") + result.opening.requested.toUpperCase() + " / " + result.opening.achieved.toUpperCase(),
      (vi ? "Nước: " : "Turns: ") + m.turns + (vi ? " · Xoay cả khối: " : " · Cube rotations: ") + m.rotations,
      formatStepsText(held.phases.map(phase => ({ title: phase.name.startsWith("f2l_") ? "F2L " + phase.name.slice(4) : phase.name.toUpperCase(), moves: phase.moves })), language));
  }
  return lines.join("\n");
}
