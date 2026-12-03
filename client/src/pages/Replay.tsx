import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { SolutionSteps } from "@/components/common/SolutionSteps";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { Button, buttonClass } from "@/components/ui/Button";
import { Play } from "@/components/ui/Icon";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { parseReplayLink } from "@/lib/replayLink";
import { formatSolveTime } from "@/lib/solveHistory";
import { validateRecordedSolution } from "@/lib/fastCube";
import { readSolverSettings } from "@/lib/appSettings";
import { orientForCross, scrambledState } from "@/lib/scrambleOrientation";
import { usesFastCubeValidation } from "@/lib/solutionNotation";
import { validateSolutionForEvent } from "@/lib/solutionValidation";
import { timerEventLabel } from "@/lib/timerEvents";
import { buildTimerPath } from "@/lib/timerLink";

type Checked = { status: "checking" } | { status: "ok"; normalized: string; moves: number } | { status: "invalid" };

/** Trang xem lại lượt giải được chia sẻ bằng link: dữ liệu nằm hoàn toàn trong URL, không cần tài khoản. */
export default function Replay() {
  const { language, t } = useLanguage();
  const search = useSearch();
  const link = useMemo(() => parseReplayLink(search), [search]);
  const [checked, setChecked] = useState<Checked>({ status: "checking" });
  const [runId, setRunId] = useState(0);
  // Link xem lại cũ không mang các giai đoạn: tìm lại từ dữ liệu kỷ lục để vẫn hiện từng giai đoạn.
  const [recoveredSteps, setRecoveredSteps] = useState<string | null>(null);

  useEffect(() => {
    if (!link) return;
    let cancelled = false;
    setChecked({ status: "checking" });
    setRunId(0);
    // 3×3 kiểm theo đúng khung của khối 3D (như lúc lưu lượt giải ở trang Bấm giờ), event khác kiểm bằng cubing.js.
    const validation = usesFastCubeValidation(link.eventId) && link.frame !== "wca"
      ? Promise.resolve().then(() => {
          const result = validateRecordedSolution(orientForCross(scrambledState(link.scramble), readSolverSettings().crossColor), link.solution);
          return result.valid
            ? { ok: true as const, normalized: result.normalized, moves: result.moves.length }
            : { ok: false as const, normalized: result.normalized, moves: 0 };
        })
      : validateSolutionForEvent(link.eventId, link.scramble, link.solution);
    validation
      .then(result => {
        if (!cancelled) setChecked(result.ok && result.moves > 0 ? { status: "ok", normalized: result.normalized, moves: result.moves } : { status: "invalid" });
      })
      .catch(() => {
        if (!cancelled) setChecked({ status: "invalid" });
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  useEffect(() => {
    setRecoveredSteps(null);
    if (!link || link.steps) return;
    let cancelled = false;
    void import("@/features/wca/lib/wrReconstructions").then(({ wrStepsForLink }) => {
      if (!cancelled) setRecoveredSteps(wrStepsForLink(link.eventId, link.scramble, link.solution));
    });
    return () => {
      cancelled = true;
    };
  }, [link]);

  if (!link || checked.status === "invalid") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <EmptyState title={t("replay.invalid")} description={t("replay.invalidHelp")} />
        <Link href="/timer" className={`${buttonClass("primary", "md")} mt-4 inline-flex`}>
          {t("replay.openTimer")}
        </Link>
      </div>
    );
  }

  const result = link.penalty === "DNF" ? "DNF" : link.elapsedMs === null ? "—" : formatSolveTime(link.elapsedMs + (link.penalty === "+2" ? 2000 : 0)) + (link.penalty === "+2" ? "+" : "");
  const tps = checked.status === "ok" && link.elapsedMs && link.elapsedMs > 0 ? (checked.moves / (link.elapsedMs / 1000)).toFixed(2) : null;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader title={t("replay.title")} description={`${timerEventLabel(link.eventId, language)} · ${result}`} compactOnMobile />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <SectionCard title={t("replay.cube")}>
          <div className="h-72 sm:h-96">
            {checked.status === "ok" ? (
              <PuzzleScramblePreview eventId={link.eventId} scramble={link.scramble} language={language} animationAlg={checked.normalized} animationRunId={runId} wcaFrame={link.frame === "wca"} only3d />
            ) : null}
          </div>
          <Button variant="primary" size="md" type="button" className="mt-4 w-full gap-1" disabled={checked.status !== "ok"} onClick={() => setRunId(value => value + 1)}>
            <Play className="text-base" aria-hidden="true" />
            {t("timer.playSolution")}
          </Button>
        </SectionCard>
        <div className="flex flex-col gap-4">
          <SectionCard title={t("replay.stats")}>
            <dl className="m-0 grid grid-cols-2 gap-3 text-sm">
              <dt className="text-muted">{t("replay.result")}</dt>
              <dd className="m-0 text-right font-semibold tabular-nums">{result}</dd>
              <dt className="text-muted">{t("timer.moves")}</dt>
              <dd className="m-0 text-right font-semibold tabular-nums">{checked.status === "ok" ? checked.moves : "—"}</dd>
              <dt className="text-muted">{t("timer.tps")}</dt>
              <dd className="m-0 text-right font-semibold tabular-nums">{tps ?? "—"}</dd>
            </dl>
          </SectionCard>
          <PhoneCollapse title={t("replay.scramble")}>
          <SectionCard title={t("replay.scramble")}>
            <p className="m-0 break-words font-mono text-sm text-ink">{link.scramble}</p>
            <Link href={buildTimerPath(link.eventId, link.scramble)} className={`${buttonClass("secondary", "md")} mt-3 inline-flex`}>
              {t("replay.tryScramble")}
            </Link>
          </SectionCard>
          </PhoneCollapse>
        </div>
        {/* Cả hàng dưới: lời giải dài (4×4, 5×5 hơn 15 giai đoạn) chảy hai cột thay vì kéo cột phải dài hơn khối 3D. */}
        <SectionCard title={t("replay.solution")} className="lg:col-span-2">
          <SolutionSteps text={link.steps ?? recoveredSteps ?? link.solution} ariaLabel={t("replay.solution")} columns />
        </SectionCard>
      </div>
    </div>
  );
}
