import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { SolutionSteps } from "@/components/common/SolutionSteps";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { Button, buttonClass } from "@/components/ui/Button";
import { Play } from "@/components/ui/Icon";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { EmptyState, PageHeader, SectionCard, pageContainerClass } from "@/components/ui/StudioUI";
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
      <div className={pageContainerClass("narrow", "flex flex-col items-center")}>
        <div className="w-full max-w-xl">
          <EmptyState title={t("replay.invalid")} description={t("replay.invalidHelp")} />
        </div>
        <Link href="/timer" className={`${buttonClass("primary", "md")} mt-4 inline-flex`}>
          {t("replay.openTimer")}
        </Link>
      </div>
    );
  }

  const result = link.penalty === "DNF" ? "DNF" : link.elapsedMs === null ? "—" : formatSolveTime(link.elapsedMs + (link.penalty === "+2" ? 2000 : 0)) + (link.penalty === "+2" ? "+" : "");
  const tps = checked.status === "ok" && link.elapsedMs && link.elapsedMs > 0 ? (checked.moves / (link.elapsedMs / 1000)).toFixed(2) : null;

  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader title={t("replay.title")} description={`${timerEventLabel(link.eventId, language)} · ${result}`} compactOnMobile />
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <section aria-label={t("replay.cube")} className="flex flex-col items-center">
          <h2 className="sr-only">{t("replay.cube")}</h2>
          <div className="h-72 w-full max-w-md sm:h-96">
            {checked.status === "ok" ? (
              <PuzzleScramblePreview eventId={link.eventId} scramble={link.scramble} language={language} animationAlg={checked.normalized} animationRunId={runId} wcaFrame={link.frame === "wca"} only3d />
            ) : null}
          </div>
          <Button variant="primary" size="md" type="button" className="mt-4 gap-1" disabled={checked.status !== "ok"} onClick={() => setRunId(value => value + 1)}>
            <Play className="text-base" aria-hidden="true" />
            {t("timer.playSolution")}
          </Button>
        </section>
        <div className="flex flex-col gap-4">
          <section aria-label={t("replay.stats")}>
            <h2 className="sr-only">{t("replay.stats")}</h2>
            <dl className="m-0 flex justify-center gap-10 text-center">
              {[
                [t("replay.result"), result],
                [t("timer.moves"), checked.status === "ok" ? String(checked.moves) : "—"],
                [t("timer.tps"), tps ?? "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-xs font-semibold text-muted">{label}</dt>
                  <dd className="m-0 font-display text-3xl font-bold tabular-nums tracking-tight text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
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
        <SectionCard title={t("replay.solution")}>
          <SolutionSteps text={link.steps ?? recoveredSteps ?? link.solution} ariaLabel={t("replay.solution")} columns />
        </SectionCard>
      </div>
    </div>
  );
}
