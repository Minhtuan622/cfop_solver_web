import type { CrossColor, F2LSlot, LastLayerMode, OpeningMode, SolverResult } from "@/lib/solverRuntime";
import { simplePhase } from "@/contexts/LanguageContext";
import { downloadFile } from "@/lib/browserDownload";
import { orientForCross, solutionSetupRotation } from "@/lib/scrambleOrientation";

export const F2L_SLOTS: F2LSlot[] = ["FR", "FL", "BL", "BR"];
export const OPENING_OPTIONS: { value: OpeningMode; vi: string; en: string; compact: string }[] = [
  { value: "cross", vi: "Cross chuẩn", en: "Standard Cross", compact: "CROSS" }, { value: "auto", vi: "Tự động · mức cao nhất trong 8 nước", en: "Auto · highest tier within 8 moves", compact: "AUTO" },
  { value: "xcross", vi: "XCross · Cross + 1 F2L", en: "XCross · Cross + 1 F2L", compact: "XCROSS" },
  { value: "xxcross", vi: "XXCross · Cross + 2 F2L", en: "XXCross · Cross + 2 F2L", compact: "XXCROSS" }, { value: "xxxcross", vi: "XXXCross · Cross + 3 F2L", en: "XXXCross · Cross + 3 F2L", compact: "XXXCROSS" },
  { value: "xxxxcross", vi: "XXXXCross · Full F2L", en: "XXXXCross · Full F2L", compact: "XXXXCROSS" },
];
export const LAST_LAYER_OPTIONS: { value: LastLayerMode; vi: string; en: string; compact: string }[] = [
  { value: "auto", vi: "Tự động · ZBLL → 1LLL → OLL/PLL", en: "Auto · ZBLL → 1LLL → OLL/PLL", compact: "AUTO" }, { value: "oll_pll", vi: "OLL + PLL · 2 giai đoạn", en: "OLL + PLL · 2 phases", compact: "OLL/PLL" },
  { value: "zbll", vi: "ZBLL · cần EO", en: "ZBLL · EO required", compact: "ZBLL" }, { value: "1lll", vi: "1LLL · 1 giai đoạn", en: "1LLL · 1 phase", compact: "1LLL" },
];

const PHASE_LESSON_URL: Record<string, string> = {
  cross: "https://www.speedsolving.com/wiki/index.php?title=Cross", f2l: "https://www.speedsolving.com/wiki/index.php?title=F2L",
  oll: "https://www.speedsolving.com/wiki/index.php?title=OLL", pll: "https://www.speedsolving.com/wiki/index.php?title=PLL",
};

export function phaseStudyNote(name: string, language: "vi" | "en") {
  const vi = language === "vi";
  if (name.startsWith("xxxxcross") || name.startsWith("xxxcross") || name.startsWith("xxcross") || name.startsWith("xcross")) return vi ? "Đây là phần mở đầu của cách giải. Ứng dụng đã kiểm tra để các bước sau vẫn khớp với khối của bạn." : "This is the beginning of the solution. The app has checked that the following steps still match your cube.";
  if (name === "cross") return vi ? "Đây là phần nền để những bước tiếp theo có thể diễn ra đúng thứ tự." : "This creates the base for the remaining steps.";
  if (name.startsWith("f2l")) return vi ? "Ứng dụng đang lần lượt đưa các mảnh về đúng chỗ." : "The app is putting the pieces back into place.";
  if (name === "oll" || name === "zbll") return vi ? "Ứng dụng đang chỉnh các màu trên mặt trên cho cùng hướng." : "The app is aligning the colors on the top side.";
  return vi ? "Đây là các bước cuối để hoàn thành toàn bộ khối." : "These are the final steps to finish the cube.";
}

export function phaseLessonUrl(name: string) {
  if (name === "zbll") return "https://www.speedsolving.com/wiki/index.php/ZBLL";
  if (name === "1lll") return "https://www.speedsolving.com/wiki/index.php/1LLL";
  return name.startsWith("f2l") || name.startsWith("xcross") || name.startsWith("xxcross") || name.startsWith("xxxcross") || name.startsWith("xxxxcross") ? PHASE_LESSON_URL.f2l : PHASE_LESSON_URL[name] ?? "https://www.speedsolving.com/wiki/index.php/CFOP_method";
}

export function openingModeLabel(mode: string, language: "vi" | "en") {
  const achieved: Record<string, { vi: string; en: string }> = { xcross: { vi: "XCross", en: "XCross" }, xxcross: { vi: "XXCross", en: "XXCross" }, xxxcross: { vi: "XXXCross", en: "XXXCross" }, xxxxcross: { vi: "XXXXCross · Full F2L", en: "XXXXCross · Full F2L" } };
  return OPENING_OPTIONS.find((option) => option.value === mode)?.[language] ?? achieved[mode]?.[language] ?? mode.toUpperCase();
}

export function lastLayerModeLabel(mode: string, language: "vi" | "en") {
  const achieved: Record<string, { vi: string; en: string }> = { oll_pll: { vi: "OLL + PLL", en: "OLL + PLL" }, zbll: { vi: "ZBLL", en: "ZBLL" }, "1lll": { vi: "1LLL", en: "1LLL" } };
  return LAST_LAYER_OPTIONS.find((option) => option.value === mode)?.[language] ?? achieved[mode]?.[language] ?? mode.toUpperCase();
}

export function lastLayerCaseLabel(caseId: string | null | undefined) {
  if (!caseId) return null;
  if (caseId.includes("/")) {
    const [oll, pll] = caseId.split("/");
    if (oll && pll) return `OLL ${oll} · PLL ${pll === "solved" ? "skip" : pll}`;
  }
  return caseId;
}

export function phaseCaseLabel(name: string, caseId: string | null | undefined) {
  if (!caseId) return null;
  return caseId;
}

/**
 * The report is given heldNotationResult: its notation is already transformed
 * for Cross-down, whereas its sticker states remain in the studio frame.
 * Align only the downloaded state snapshots to that notation.
 * Keep report@1 fields; optional frame metadata distinguishes corrected held
 * reports from earlier reports and from untransformed studio reports.
 */
export function cfopReportPayload(result: SolverResult, crossColor?: CrossColor) {
  const stateInFrame = (state: string) => crossColor ? orientForCross(state, crossColor) : state;
  return {
    format: "cfop-solver-studio/report@1",
    exportedAt: new Date().toISOString(),
    totalMoves: result.trace.length,
    algorithm: result.algorithm,
    opening: result.opening,
    last_layer: result.last_layer,
    phases: result.phases.map(phase => ({ ...phase, state_after: stateInFrame(phase.state_after) })),
    trace: result.trace.map(step => ({ ...step, state: stateInFrame(step.state) })),
    ...(crossColor ? {
      coordinateFrame: {
        notation: "held-cross-down",
        stickerStates: "held-cross-down",
        crossColor,
        setupRotation: solutionSetupRotation(crossColor),
      },
    } : {}),
  };
}

export function exportCFOPJson(result: SolverResult, crossColor?: CrossColor) {
  downloadFile("cfop-solution-report.json", "application/json", JSON.stringify(cfopReportPayload(result, crossColor), null, 2));
}

export function formatStepsText(
  steps: readonly { title: string; moves: readonly string[] }[],
  language: "vi" | "en",
  setupRotation?: string
) {
  const moves = steps.flatMap(step => step.moves);
  const lines = steps
    .filter(step => step.moves.length > 0)
    .map(step => `${step.title}: ${step.moves.join(" ")}`);
  if (setupRotation) lines.unshift(`${language === "vi" ? "Xoay trước" : "Setup rotation"}: ${setupRotation}`);
  lines.push(`${language === "vi" ? "Toàn bộ" : "Full solution"} (${moves.length}): ${moves.join(" ")}`);
  return lines.join("\n");
}

export function formatSolutionText(result: SolverResult, language: "vi" | "en", setupRotation?: string) {
  const steps = result.phases.map(phase => ({
    title: simplePhase(phase.name, language),
    // Copy the measured execution displayed in the report and Follow guide.
    moves: phase.moves,
  }));
  return formatStepsText(steps, language, setupRotation);
}
