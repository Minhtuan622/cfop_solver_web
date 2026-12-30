import { afterPaint } from "@/lib/afterPaint";
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { audioContext } from "@/lib/sound";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTimerReadout, type SolvePhaseSplit } from "@/lib/solveHistory";
import { useCloseRequest } from "@/lib/useCloseRequest";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { isolateElement } from "./isolateElement";
import { useFitDigits } from "./useFitDigits";
import { PaceResult, PaceTrack, type PaceRunner } from "@/features/timer/components/PaceTrack";
import type { Pace } from "@/features/timer/lib/pace";
import { appendManualPhaseMark, finishManualPhaseSplits, MANUAL_MARK_PHASES } from "@/features/timer/lib/manualPhaseSplits";

export type TimerCompletion = {
  elapsedMs: number;
  inspectionMs: number;
  automaticPenalty: "none" | "+2" | "DNF";
  phaseSplits: SolvePhaseSplit[];
};

/** Chuỗi đúng như trên màn: dưới một phút thì bỏ "00:" cho số to và gọn. */
function shownReadout(readout: string) {
  const cut = Math.max(readout.lastIndexOf("."), readout.lastIndexOf(","));
  return cut <= 0 ? readout : readout.slice(0, cut).replace(/^0+:/, "") + readout.slice(cut);
}

/** Phần thập phân nhạt hơn để mắt đọc phần giây trước. */
function splitReadout(readout: string) {
  const cut = Math.max(readout.lastIndexOf("."), readout.lastIndexOf(","));
  if (cut <= 0) return readout;
  // Dưới một phút thì bỏ "00:" cho số to và gọn, như các timer speedcubing quen thuộc.
  const head = readout.slice(0, cut).replace(/^0+:/, "");
  return (
    <>
      {head}
      <span className="text-muted">{readout.slice(cut)}</span>
    </>
  );
}

// Bấm nút bằng chuột thì nút giữ focus; phím cách tiếp theo phải chạy đồng hồ chứ không bấm lại nút đó.
// Theo dõi ở mức module: đồng hồ có thể được dựng lại sau cú bấm đó (đổi loại Rubik).
let focusByPointer = false;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => (focusByPointer = true), true);
  window.addEventListener(
    "keydown",
    event => {
      // Trình duyệt tự điền ô nhập bắn "keydown" không có key.
      if (event.key === "Tab" || event.key?.startsWith("Arrow")) focusByPointer = false;
    },
    true,
  );
}

export function SolveTimer({
  onComplete,
  soundEnabled = true,
  voiceEnabled = true,
  metronomeEnabled = false,
  metronomeBpm = 60,
  inspectionEnabled = true,
  hideRunningTime = false,
  holdMs = 0,
  keepTouchHint = false,
  onModeChange,
  header,
  fillOnPhone = false,
  hideTouchHint = false,
  compact = false,
  pace = null,
  runner,
  capturePhaseSplits = false,
  onExpandHeader,
}: {
  /** Kỷ lục để linh vật chạy đua theo; null thì không hiện. */
  pace?: Pace | null;
  runner?: PaceRunner;
  /** Opt-in only for ordinary 3×3 full solves in TimerLab. */
  capturePhaseSplits?: boolean;
  /** Người đã quen (đã có vài lượt) thì không cần dòng hướng dẫn chạm. */
  hideTouchHint?: boolean;
  /** Thẻ thấp cho khu ôn tập: số nhỏ hơn, không chiếm nửa màn hình. */
  compact?: boolean;
  /** Điện thoại: thẻ giãn hết phần còn lại của trang Bấm giờ (trang không cuộn). */
  fillOnPhone?: boolean;
  /** Phần đầu thẻ phải cuộn vì thiếu chỗ: hiện nút mở trọn đề. */
  onExpandHeader?: () => void;
  /** Nội dung đặt trong cùng thẻ, phía trên số đo (scramble). Ẩn khi đang chạy. */
  header?: ReactNode;
  onComplete?: (completion: TimerCompletion) => void;
  soundEnabled?: boolean;
  voiceEnabled?: boolean;
  metronomeEnabled?: boolean;
  metronomeBpm?: number;
  inspectionEnabled?: boolean;
  hideRunningTime?: boolean;
  /** Phải giữ tay đủ lâu thì thả ra đồng hồ mới chạy (giống Stackmat). Không áp dụng cho lúc mở quan sát. */
  holdMs?: number;
  /** Chưa có lượt nào: giữ dòng hướng dẫn chạm cả trên điện thoại thấp. */
  keepTouchHint?: boolean;
  onModeChange?: (
    mode: "ready" | "inspection" | "running" | "completed"
  ) => void;
}) {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<
    "ready" | "inspection" | "running" | "completed"
  >("ready");
  const [elapsed, setElapsed] = useState(0);
  /** Kỷ lục lúc bắt đầu lượt: lượt vừa xong có thành PB thì vẫn so với mốc cũ. */
  const racing = useRef<Pace | null>(null);
  /** Phạt của lượt vừa dừng: DNF thì không so, +2 thì cộng vào trước khi so. */
  const [stoppedPenalty, setStoppedPenalty] = useState<TimerCompletion["automaticPenalty"]>("none");
  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;
  useEffect(() => {
    onModeChangeRef.current?.(mode);
  }, [mode]);
  const [inspectionRemaining, setInspectionRemaining] = useState(15_000);
  const [inspectionElapsed, setInspectionElapsed] = useState(0);
  const [armed, setArmed] = useState(false);
  const armedRef = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  const digitsRef = useRef<HTMLParagraphElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const helpId = useId();
  const [headerClipped, setHeaderClipped] = useState(false);
  const [inspectionCancelled, setInspectionCancelled] = useState(false);
  const armedAt = useRef(0);
  const [holding, setHolding] = useState(false);
  const startedAt = useRef(0);
  const carried = useRef(0);
  // Guard against two stop events before React renders the completed mode.
  const runningRef = useRef(false);
  const splitCompletionPendingRef = useRef(false);
  const stoppedAt = useRef(-Infinity);
  /** Lúc nhấn Shift khi đang giải: chưa biết là phím dừng hay phần đầu của Shift+Tab. */
  const shiftAt = useRef<number | null>(null);
  const splitRef = useRef<{ enabled: boolean; discarded: boolean; marks: readonly number[] }>({ enabled: false, discarded: false, marks: [] });
  const [splitState, setSplitState] = useState(splitRef.current);
  const [splitOutcome, setSplitOutcome] = useState<"saved" | "incomplete" | null>(null);
  const updateSplits = (next: typeof splitRef.current) => {
    splitRef.current = next;
    setSplitState(next);
  };
  const resetSplits = (enabled = false) => {
    updateSplits({ enabled, discarded: false, marks: [] });
    setSplitOutcome(null);
  };
  const discardSplits = () => {
    const current = splitRef.current;
    if (current.enabled && !current.discarded) updateSplits({ ...current, discarded: true, marks: [] });
  };
  const markPhase = () => {
    const current = splitRef.current;
    if (!runningRef.current || !capturePhaseSplits || !current.enabled || current.discarded) return;
    const marks = appendManualPhaseMark(current.marks, carried.current + performance.now() - startedAt.current);
    if (marks !== current.marks) updateSplits({ ...current, marks });
  };
  // Losing eligibility during an attempt never enables capture again mid-solve.
  useEffect(() => {
    if (!capturePhaseSplits) discardSplits();
  }, [capturePhaseSplits]);
  const inspectionAt = useRef(0);
  const inspectionDuration = useRef(0);
  const inspectionCues = useRef(new Set<number>());
  const labels =
    language === "vi"
      ? {
          inspection: "QUAN SÁT",
          inspectHelp:
            "Quan sát scramble và lên kế hoạch Cross/F2L trước khi bấm giải.",
          startInspect: "Bắt đầu quan sát",
          startSolve: "Bắt đầu giải",
          inspectionEnd: "Đã hết giờ quan sát — bấm để bắt đầu giải.",
          inspectionPlusTwo: "Quan sát vượt 15 giây: lượt này sẽ +2.",
          inspectionDnf: "Quan sát vượt 17 giây: lượt này sẽ DNF.",
          solving: "Đang giải…",
          armed: "THẢ SPACE / ENTER / CHẠM",
          holding: "GIỮ THÊM…",
          cancelInspection: "ESC · HỦY QUAN SÁT",
        }
      : {
          inspection: "INSPECTION",
          inspectHelp:
            "Inspect the scramble and plan Cross/F2L before starting your solve.",
          startInspect: "Start inspection",
          startSolve: "Start solve",
          inspectionEnd: "Inspection is complete — start your solve.",
          inspectionPlusTwo:
            "Inspection exceeded 15 seconds: this solve will receive +2.",
          inspectionDnf:
            "Inspection exceeded 17 seconds: this solve will be DNF.",
          solving: "Solving…",
          armed: "RELEASE SPACE / ENTER / TOUCH",
          holding: "KEEP HOLDING…",
          cancelInspection: "ESC · CANCEL INSPECTION",
        };
  const penaltyForInspection = (
    ms: number
  ): TimerCompletion["automaticPenalty"] =>
    ms > 17_000 ? "DNF" : ms > 15_000 ? "+2" : "none";
  const beep = (frequency: number) => {
    if (!soundEnabled) return;
    try {
      const context = audioContext();
      if (!context) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.11, context.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        context.currentTime + 0.13
      );
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.14);
    } catch {
    }
  };
  const speak = (text: string) => {
    if (!soundEnabled || !voiceEnabled) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "vi" ? "vi-VN" : "en-US";
      utterance.rate = 1.05;
      utterance.volume = 0.9;
      synth.speak(utterance);
    } catch {
    }
  };
  const startInspection = () => {
    setInspectionCancelled(false);
    resetSplits();
    carried.current = 0;
    inspectionDuration.current = 0;
    inspectionCues.current.clear();
    setElapsed(0);
    setInspectionElapsed(0);
    setInspectionRemaining(15_000);
    inspectionAt.current = performance.now();
    setMode("inspection");
  };
  const cancelInspection = () => {
    setInspectionCancelled(true);
    resetSplits();
    armedRef.current = false;
    carried.current = 0;
    inspectionDuration.current = 0;
    inspectionCues.current.clear();
    setElapsed(0);
    setInspectionElapsed(0);
    setInspectionRemaining(15_000);
    setArmed(false);
    setMode("ready");
  };
  const startSolve = () => {
    inspectionDuration.current = Math.max(
      0,
      performance.now() - inspectionAt.current
    );
    startedAt.current = performance.now();
    runningRef.current = true;
    resetSplits(capturePhaseSplits);
    racing.current = pace;
    setMode("running");
  };
  const startDirect = () => {
    setInspectionCancelled(false);
    carried.current = 0;
    inspectionDuration.current = 0;
    setElapsed(0);
    startedAt.current = performance.now();
    runningRef.current = true;
    resetSplits(capturePhaseSplits);
    racing.current = pace;
    setMode("running");
  };
  const stopSolve = (
    finalElapsed = carried.current + performance.now() - startedAt.current,
    forcedPenalty?: TimerCompletion["automaticPenalty"]
  ) => {
    if (!runningRef.current) return;
    runningRef.current = false;
    stoppedAt.current = performance.now();
    carried.current = finalElapsed;
    const penalty = forcedPenalty ?? penaltyForInspection(inspectionDuration.current);
    const capture = splitRef.current;
    const phaseSplits = capturePhaseSplits && capture.enabled && !capture.discarded
      ? finishManualPhaseSplits(capture.marks, finalElapsed, penalty)
      : [];
    if (capture.enabled) setSplitOutcome(phaseSplits.length ? "saved" : "incomplete");
    // Số hiện trên đồng hồ phải đúng số được lưu (mili giây làm tròn).
    setElapsed(Math.round(finalElapsed));
    setStoppedPenalty(penalty);
    setMode("completed");
    // performance.now() cho số lẻ; server và lịch sử chỉ nhận mili giây nguyên.
    if (!onComplete || (finalElapsed <= 0 && forcedPenalty !== "DNF")) return;
    const completion: TimerCompletion = {
      elapsedMs: Math.round(finalElapsed),
      inspectionMs: Math.round(inspectionDuration.current),
      automaticPenalty: penalty,
      phaseSplits,
    };
    // Lưu và tính lại thống kê sau khi số dừng đã lên màn hình: lịch sử cả chục nghìn lượt làm việc đó mất vài trăm ms.
    if (capture.enabled) splitCompletionPendingRef.current = true;
    afterPaint(() => {
      try {
        onComplete(completion);
      } finally {
        splitCompletionPendingRef.current = false;
      }
    });
  };
  const beginFromReady = () => {
    if (splitCompletionPendingRef.current) return;
    if (mode === "ready" || mode === "completed") {
      if (inspectionEnabled) startInspection();
      else startDirect();
    } else if (mode === "inspection") startSolve();
  };
  const toggle = () => {
    // Phím vừa dừng đồng hồ có thể còn sinh thêm một cú bấm vào nút đang focus: đừng chạy lượt mới.
    if (performance.now() - stoppedAt.current < 400) return;
    if (mode === "ready" || mode === "completed" || mode === "inspection")
      beginFromReady();
    else stopSolve();
  };
  // Thả tay ở trạng thái này có làm đồng hồ chạy ngay không: mở quan sát thì không cần giữ.
  const requiredHold = () =>
    mode === "inspection" || !inspectionEnabled ? holdMs : 0;
  const armStart = () => {
    if (splitCompletionPendingRef.current) return;
    if (mode === "ready" || mode === "completed" || mode === "inspection") {
      armedRef.current = true;
      armedAt.current = performance.now();
      setHolding(requiredHold() > 0);
      setArmed(true);
    }
  };
  const releaseStart = () => {
    if (!armedRef.current) return;
    armedRef.current = false;
    setArmed(false);
    // Thả sớm thì thôi: vẫn đang quan sát hoặc sẵn sàng như cũ.
    if (performance.now() - armedAt.current < requiredHold()) return;
    beginFromReady();
  };
  useEffect(() => {
    if (!armed || !holding) return;
    const id = window.setTimeout(() => setHolding(false), holdMs);
    return () => window.clearTimeout(id);
  }, [armed, holding, holdMs]);
  useEffect(() => {
    if (mode !== "running" || !metronomeEnabled) return;
    const bpm = Math.max(30, Math.min(240, Math.round(metronomeBpm) || 60));
    const id = window.setInterval(() => beep(980), 60_000 / bpm);
    return () => window.clearInterval(id);
  }, [mode, metronomeEnabled, metronomeBpm, soundEnabled]);
  useEffect(() => {
    if (mode !== "running") return;
    const id = window.setInterval(
      () => setElapsed(carried.current + performance.now() - startedAt.current),
      20
    );
    return () => window.clearInterval(id);
  }, [mode]);
  useEffect(() => {
    if (mode !== "inspection") return;
    const id = window.setInterval(() => {
      const next = Math.max(0, performance.now() - inspectionAt.current);
      setInspectionElapsed(next);
      setInspectionRemaining(Math.max(0, 15_000 - next));
    }, 30);
    return () => window.clearInterval(id);
  }, [mode]);
  useEffect(() => {
    if (mode !== "inspection") return;
    const cues: ReadonlyArray<readonly [number, number, string]> =
      language === "vi"
        ? [
            [8_000, 660, "Tám giây"],
            [12_000, 880, "Mười hai giây"],
          ]
        : [
            [8_000, 660, "Eight seconds"],
            [12_000, 880, "Twelve seconds"],
          ];
    for (const [threshold, frequency, words] of cues) {
      if (
        inspectionElapsed >= threshold &&
        !inspectionCues.current.has(threshold)
      ) {
        inspectionCues.current.add(threshold);
        beep(frequency);
        speak(words);
      }
    }
  }, [inspectionElapsed, mode]);
  const isInteractiveTarget = (target: EventTarget | null) => {
    const element = target as HTMLElement | null;
    const tag = element?.tagName;
    return (
      element?.isContentEditable ||
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      tag === "BUTTON" ||
      tag === "A"
    );
  };
  /** Đang mở hộp thoại hay bảng Tùy chọn che đồng hồ thì phím cách không được khởi động nó. */
  const isBehindDialog = () =>
    Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"]')).some(
      dialog => !dialog.contains(sectionRef.current)
    );
  const touchStart = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch" || isInteractiveTarget(event.target))
      return;
    // Đề đang phải cuộn: ngón tay đặt lên đó là để đọc, không phải giữ để chạy.
    const header = headerRef.current;
    if (header && header.contains(event.target as Node) && header.scrollHeight > header.clientHeight + 1) return;
    event.preventDefault();
    if (mode === "running") stopSolve();
    else armStart();
  };
  const touchEnd = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch" || isInteractiveTarget(event.target))
      return;
    event.preventDefault();
    releaseStart();
  };
  useEffect(() => {
    if (mode !== "running") shiftAt.current = null;
  }, [mode]);
  useEffect(() => {
    const timerKey = (event: KeyboardEvent) =>
      event.code === "Space" || event.code === "Enter";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape" && (mode === "running" || !isInteractiveTarget(event.target))) {
        if (mode === "inspection") {
          event.preventDefault();
          cancelInspection();
          return;
        }
        if (mode === "running") {
          event.preventDefault();
          stopSolve(
            carried.current + performance.now() - startedAt.current,
            "DNF"
          );
          return;
        }
      }
      // Đang giải thì phím nào cũng dừng, như Stackmat và csTimer. Trừ tổ hợp phím của
      // trình duyệt (Ctrl+R, Ctrl+W), phím chuyển cửa sổ và âm lượng, để bấm nhầm không lưu một lượt sai.
      if (mode === "running") {
        if (event.altKey || event.metaKey || event.ctrlKey || /^(Alt|Meta|Control|Tab|Audio|Media)/.test(event.key)) {
          shiftAt.current = null;
          return;
        }
        // Shift+Tab chỉ đi lùi giữa các nút đang thấy. Shift một mình vẫn dừng như mọi phím, tính từ lúc nhấn.
        if (event.key === "Shift") {
          if (!event.repeat) shiftAt.current ??= performance.now();
          return;
        }
        const pressedAt = shiftAt.current ?? performance.now();
        shiftAt.current = null;
        // Only an opted-in attempt reserves S for a mark. It never stops a
        // measured attempt, even after the last mark or discarding marks.
        if (splitRef.current.enabled && event.code === "KeyS") {
          event.preventDefault();
          if (!event.repeat) markPhase();
          return;
        }
        // Native keyboard activation for explicitly focused mark/discard
        // controls; a pointer click blurs them so Space remains the normal stop.
        if (splitRef.current.enabled && !focusByPointer && timerKey(event) &&
            (event.target as HTMLElement | null)?.closest?.("[data-phase-control]")) {
          if (event.repeat) event.preventDefault();
          return;
        }
        event.preventDefault();
        if (!event.repeat) stopSolve(carried.current + pressedAt - startedAt.current);
        return;
      }
      if (!timerKey(event) || isInteractiveTarget(event.target) || isBehindDialog()) return;
      event.preventDefault();
      if (!event.repeat) armStart();
    };
    // Chạy trước chính nút đó (capture): ô chọn loại Rubik, chọn phiên tự mở bằng phím cách nếu nhận được phím.
    const onKeyOnClickedButton = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!focusByPointer || target?.tagName !== "BUTTON") return;
      if (mode === "running" || !timerKey(event) || isBehindDialog()) return;
      event.preventDefault();
      event.stopPropagation();
      target.blur();
      if (!event.repeat) armStart();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift" && shiftAt.current !== null) {
        const pressedAt = shiftAt.current;
        shiftAt.current = null;
        if (mode === "running") stopSolve(carried.current + pressedAt - startedAt.current);
        return;
      }
      if (!timerKey(event) || isInteractiveTarget(event.target)) return;
      event.preventDefault();
      releaseStart();
    };
    const onWindowBlur = () => {
      shiftAt.current = null;
      armedRef.current = false;
      setArmed(false);
    };
    window.addEventListener("keydown", onKeyOnClickedButton, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("keydown", onKeyOnClickedButton, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
    };
  });
  const isInspection = mode === "inspection";
  const isRunning = mode === "running";
  // Đang quan sát hay đang giải đều chiếm trọn màn hình, chạm chỗ nào cũng được.
  const isFullscreen = isRunning || isInspection;
  const readout = isInspection
    ? formatTimerReadout(inspectionRemaining)
    : isRunning && hideRunningTime
      ? labels.solving
      : formatTimerReadout(elapsed);
  // F01: khi đồng hồ phủ màn hình, phần bị che không nhận Tab, phím hay chạm nữa.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!isFullscreen || !section) return;
    const focused = document.activeElement as HTMLElement | null;
    if (focused && focused !== document.body && !section.contains(focused)) focused.blur();
    return isolateElement(section);
  }, [isFullscreen]);
  // Nút Back của Android khi đang giải cũng là một phím: dừng và lưu lượt, không rời trang làm mất lượt.
  useCloseRequest(isFullscreen, () => (mode === "running" ? stopSolve() : cancelInspection()));
  // T01: chuỗi dài hơn một phút phải vừa bề ngang.
  useFitDigits(
    sectionRef,
    digitsRef,
    shownReadout(readout).replace(/\d/g, "8"),
    `${isFullscreen}:${compact}:${fillOnPhone}:${splitState.enabled}`,
  );
  const hasHeader = Boolean(header) && !isFullscreen;
  useEffect(() => {
    const box = headerRef.current;
    const clipped = Boolean(box && box.scrollHeight > box.clientHeight + 1);
    if (clipped !== headerClipped) setHeaderClipped(clipped);
  });
  useEffect(() => {
    const box = headerRef.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeaderClipped(box.scrollHeight > box.clientHeight + 1));
    observer.observe(box);
    return () => observer.disconnect();
  }, [hasHeader]);
  const inspectionPenalty = penaltyForInspection(inspectionElapsed);
  const helper = isInspection
    ? inspectionPenalty === "DNF"
      ? labels.inspectionDnf
      : inspectionPenalty === "+2"
        ? labels.inspectionPlusTwo
        : ""
    : "";
  // T02: chỉ thông báo khi trạng thái đổi; số đang chạy nằm trong role="timer" nên không bị đọc liên tục.
  const announcement = (() => {
    if (armed) return holding ? "" : labels.armed;
    if (mode === "running") return labels.solving;
    if (mode === "completed") {
      const result = shownReadout(formatTimerReadout(elapsed));
      return `${t("timer.clock.stopped", { time: result })}${stoppedPenalty === "none" ? "" : ` · ${stoppedPenalty}`}`;
    }
    if (mode === "inspection") {
      if (helper) return helper;
      // Đã có giọng đọc mốc 8 và 12 giây thì không đọc lần nữa.
      const spoken = soundEnabled && voiceEnabled;
      if (!spoken && inspectionElapsed >= 12_000) return t("timer.clock.twelve");
      if (!spoken && inspectionElapsed >= 8_000) return t("timer.clock.eight");
      return t("timer.clock.inspecting");
    }
    return inspectionCancelled ? t("timer.clock.cancelled") : "";
  })();
  return (
    <section
      ref={sectionRef}
      role="group"
      aria-label={t("timer.clock.label")}
      aria-describedby={helpId}
      onPointerDown={touchStart}
      onPointerUp={touchEnd}
      onPointerCancel={() => {
        armedRef.current = false;
        setArmed(false);
      }}
      className={cn(
        "rounded-card px-4 pt-10 pb-6 pad:pt-3 pad:pb-3 text-center transition-colors duration-150 @container",
        isFullscreen
          ? cn(
              "fixed inset-0 z-50 flex touch-none flex-col items-center justify-center rounded-none",
              isRunning ? "bg-surface" : armed ? (holding ? "bg-danger-soft" : "bg-primary-soft") : "bg-warning-soft"
            )
          : cn(
              "relative coarse:flex coarse:min-h-72 coarse:flex-col coarse:items-center coarse:justify-center desk:!pt-3 desk:!pb-2",
              fillOnPhone &&
                "max-md:flex max-md:!min-h-0 max-md:flex-1 max-md:flex-col max-md:items-center max-md:!justify-start max-md:!pt-1 max-md:!pb-2",
              // Điện thoại xoay ngang (rộng hơn md): chiều cao tối thiểu 18rem đẩy đồng hồ xuống dưới thanh điều hướng.
              fillOnPhone && "short:md:!min-h-28 short:!pt-1 short:!pb-1",
              compact && "!pt-3 !pb-3 coarse:!min-h-0 desk:!pt-2",
              armed
                  ? holding ? "bg-danger-soft" : "bg-primary-soft/60"
                  : "bg-transparent"
            )
      )}
    >
      <span id={helpId} className="sr-only">{t("timer.clock.help")}</span>
      <p className="sr-only" role="status">{announcement}</p>
      {hasHeader ? (
        <div
          ref={headerRef}
          data-timer-header
          className={cn(
            "mb-8 w-full pad:mb-3",
            // Điện thoại: chỉ phần đề co lại và cuộn, đồng hồ luôn giữ đủ chỗ.
            fillOnPhone && "short:!mb-1 short:max-md:!max-h-[18dvh] short:max-md:!min-h-10 max-md:!mb-2 max-md:max-h-[40dvh] max-md:min-h-12 max-md:shrink max-md:overflow-y-auto max-md:[&>div]:!max-h-none max-md:[&>div]:!overflow-visible",
          )}
        >
          {header}
        </div>
      ) : null}
      <div className={cn("flex flex-col items-center justify-center gap-4", compact && !isFullscreen && "!gap-2", fillOnPhone && !isFullscreen && "max-md:shrink-0")}>
        <p
          ref={digitsRef}
          role="timer"
          className={cn(
            "cfop-digits mb-0 max-w-full font-display font-bold leading-none tracking-tight tabular-nums",
            isFullscreen
              ? "text-[clamp(4.5rem,min(28cqw,55dvh),28rem)]"
              : "text-[clamp(4.5rem,min(30cqw,38dvh),24rem)] tracking-[-0.05em] coarse:!text-[clamp(4.5rem,min(30cqw,31dvh),24rem)] pad:!text-[clamp(4.5rem,min(28cqw,25dvh),24rem)] pad:landscape:!text-[clamp(4.5rem,min(28cqw,20dvh),24rem)] short:!text-[clamp(3.5rem,28dvh,24rem)] desk:!text-[clamp(4.5rem,min(30cqw,28dvh),24rem)]",
            isInspection ? "text-warning" : "text-ink",
            isRunning && splitState.enabled && "!text-[clamp(3rem,min(23cqw,36dvh),20rem)]",
            compact && !isFullscreen && "!text-6xl",
            fillOnPhone && !isFullscreen && "short:max-md:!text-[min(3.5rem,20dvh)]"
          )}
        >
          {/* data-ghost: nền số 8 mờ của màn LCD ở phong cách Stackmat. */}
          <span className="cfop-digits-text" data-ghost={shownReadout(readout).replace(/\d/g, "8")}>{splitReadout(readout)}</span>
        </p>
        {hasHeader && headerClipped && onExpandHeader && !armed ? (
          <Button type="button" variant="ghost" size="sm" className="short:absolute short:bottom-1 short:right-2" onClick={onExpandHeader}>
            {t("timer.clock.fullScramble")}
          </Button>
        ) : null}
        {mode === "completed" && racing.current && stoppedPenalty !== "DNF" && !armed ? (
          <PaceResult pace={racing.current} elapsed={elapsed + (stoppedPenalty === "+2" ? 2000 : 0)} />
        ) : null}
        {/* Ẩn thời gian khi đang giải thì cũng ẩn đường đua, vì nhìn nó là biết thời gian. */}
        {isRunning && !hideRunningTime && runner && racing.current ? <PaceTrack pace={racing.current} runner={runner} elapsed={elapsed} /> : null}
        {isRunning && splitState.enabled ? (
          <div className="flex flex-col items-center gap-2 px-2 text-center">
            {splitState.discarded ? (
              <p className="m-0 text-sm text-muted" role="status">{t("timer.manualSplits.discarded")}</p>
            ) : (
              <>
                <p className="m-0 text-sm font-semibold text-ink" role="status">
                  {t("timer.manualSplits.progress", { count: splitState.marks.length })}
                  {" · "}
                  {MANUAL_MARK_PHASES[splitState.marks.length] ?? "PLL"}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {splitState.marks.length < MANUAL_MARK_PHASES.length ? (
                    <Button
                      data-phase-control
                      type="button"
                      variant="primary"
                      size="md"
                      className="min-h-12"
                      onPointerDown={event => event.stopPropagation()}
                      onPointerUp={event => event.stopPropagation()}
                      onClick={event => {
                        if (event.detail > 0) event.currentTarget.blur();
                        markPhase();
                      }}
                    >
                      {t("timer.manualSplits.mark", { phase: MANUAL_MARK_PHASES[splitState.marks.length] })}
                    </Button>
                  ) : (
                    <span className="text-sm font-semibold text-ink">{t("timer.manualSplits.finish")}</span>
                  )}
                  <Button
                    data-phase-control
                    type="button"
                    variant="ghost"
                    size="md"
                    className="min-h-12"
                    onPointerDown={event => event.stopPropagation()}
                    onPointerUp={event => event.stopPropagation()}
                    onClick={() => discardSplits()}
                  >
                    {t("timer.manualSplits.discard")}
                  </Button>
                </div>
                <p className="m-0 text-xs text-muted">{t("timer.manualSplits.runningHint")}</p>
              </>
            )}
          </div>
        ) : null}
        {capturePhaseSplits && !isFullscreen && !armed ? (
          <p role="status" className="m-0 max-w-sm text-xs text-muted">
            {splitOutcome ? t(`timer.manualSplits.${splitOutcome}`) : t("timer.manualSplits.readyHint")}
          </p>
        ) : null}
        {/* Trang Bấm giờ (fillOnPhone) bắt đầu bằng phím hoặc chạm, không cần thêm nút. */}
        {/* Trình đọc màn hình giữ phím cách và cú chạm giữ cho riêng nó, nên cần một nút thật. Ẩn cho tới khi được focus. */}
        {inspectionEnabled || fillOnPhone ? (
          <Button
            type="button"
            variant={isRunning ? "danger" : "primary"}
            size="md"
            className="sr-only focus-visible:not-sr-only focus-visible:!absolute focus-visible:bottom-2 focus-visible:z-10 focus-visible:min-h-11 focus-visible:!px-6 desk:focus-visible:bottom-auto desk:focus-visible:top-full"
            data-timer-assist
            onClick={toggle}
          >
            {isRunning
              ? language === "vi" ? "Dừng đồng hồ" : "Stop the timer"
              : inspectionEnabled && !isInspection ? labels.startInspect : labels.startSolve}
          </Button>
        ) : null}
        {!inspectionEnabled && !fillOnPhone && (
          <Button
            type="button"
            variant={mode === "running" ? "danger" : "primary"}
            size="plain"
            className="px-12 py-3 text-base"
            onClick={toggle}
          >
            {mode === "running"
              ? language === "vi"
                ? "Dừng"
                : "Stop"
              : language === "vi"
                ? "Bắt đầu"
                : "Start"}
          </Button>
        )}
      </div>
      {(mode === "ready" || mode === "completed") && !armed && !hideTouchHint ? (
        <p className={cn("mt-4 mb-0 hidden text-sm text-muted coarse:block pad:landscape:!hidden", compact && "!mt-2 !text-xs", fillOnPhone && !keepTouchHint && "max-md:[@media(max-height:46rem)]:!hidden",
          // T03: xoay ngang màn nhỏ thì hướng dẫn nằm cạnh số, không đẩy đồng hồ thành thêm một vùng cuộn.
          fillOnPhone && keepTouchHint && "short:max-md:absolute short:max-md:bottom-1 short:max-md:left-2 short:max-md:!m-0 short:max-md:max-w-[30%] short:max-md:text-left short:max-md:!text-[min(0.75rem,5dvh)] short:max-md:leading-tight")}>
          {language === "vi"
            ? "Chạm giữ vào vùng này, thả tay để bắt đầu. Chạm lần nữa để dừng."
            : "Touch and hold here, release to start. Tap again to stop."}
        </p>
      ) : null}
      {armed && (
        <div className={cn("mt-4 text-sm font-semibold", holding ? "text-danger" : "text-primary")}>
          {holding ? labels.holding : labels.armed}
        </div>
      )}
      {isInspection && (
        <p className="mt-4 mb-0 text-sm text-muted coarse:hidden">
          {labels.cancelInspection}
        </p>
      )}
      {isInspection && keepTouchHint && !armed ? (
        <p className="mt-4 mb-0 hidden text-base text-muted coarse:block">
          {language === "vi" ? "Đang quan sát khối. Chạm giữ rồi thả để bắt đầu giải." : "Inspecting. Touch and hold, then release to start solving."}
        </p>
      ) : null}
      {helper && (
        <div className={cn("rounded-panel px-4 py-3 text-sm text-ink py-2 mt-4 mb-0 text-left", isFullscreen ? "bg-surface" : "bg-warning-soft")}>
          {helper}
        </div>
      )}
    </section>
  );
}
