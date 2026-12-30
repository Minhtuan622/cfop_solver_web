import { publicOrigin } from "@/lib/nativeApp";
import { copyText } from "@/lib/copyText";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, useSearch } from "wouter";
import { SolutionSteps } from "@/components/common/SolutionSteps";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { Button, buttonClass } from "@/components/ui/Button";
import {
  AlertCircle,
  Copy,
  Play,
  Puzzle,
  RotateCcw,
  Share2,
  Timer,
} from "@/components/ui/Icon";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { Spinner } from "@/components/ui/Spinner";
import {
  EmptyState,
  PageHeader,
  SectionCard,
  pageContainerClass,
} from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { parseReplayLink } from "@/lib/replayLink";
import { formatSolveTime } from "@/lib/solveHistory";
import { validateRecordedSolution } from "@/lib/fastCube";
import { readSolverSettings } from "@/lib/appSettings";
import { orientForCross, scrambledState } from "@/lib/scrambleOrientation";
import { usesFastCubeValidation } from "@/lib/solutionNotation";
import { validateSolutionForEvent } from "@/lib/solutionValidation";
import { shareOrCopy } from "@/lib/share";
import { timerEventLabel } from "@/lib/timerEvents";
import { buildTimerPath } from "@/lib/timerLink";
import { cn } from "@/lib/utils";

const statValueClass =
  "m-0 whitespace-nowrap font-display text-[min(1.5rem,11cqw)] font-bold leading-none tabular-nums tracking-tight text-ink @[30rem]:text-4xl";

type Checked =
  | { status: "checking" }
  | { status: "ok"; normalized: string; moves: number }
  | { status: "invalid" };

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
    const validation =
      usesFastCubeValidation(link.eventId) && link.frame !== "wca"
        ? Promise.resolve().then(() => {
            const result = validateRecordedSolution(
              orientForCross(
                scrambledState(link.scramble),
                readSolverSettings().crossColor,
              ),
              link.solution,
            );
            return result.valid
              ? {
                  ok: true as const,
                  normalized: result.normalized,
                  moves: result.moves.length,
                }
              : { ok: false as const, normalized: result.normalized, moves: 0 };
          })
        : validateSolutionForEvent(link.eventId, link.scramble, link.solution);
    validation
      .then(result => {
        if (!cancelled)
          setChecked(
            result.ok && result.moves > 0
              ? {
                  status: "ok",
                  normalized: result.normalized,
                  moves: result.moves,
                }
              : { status: "invalid" },
          );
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
    void import("@/features/wca/lib/wrReconstructions").then(
      ({ wrStepsForLink }) => {
        if (!cancelled)
          setRecoveredSteps(
            wrStepsForLink(link.eventId, link.scramble, link.solution),
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [link]);

  if (!link || checked.status === "invalid") {
    return (
      <div className={pageContainerClass("narrow", "py-10")}>
        <h1 className="sr-only">{t("replay.title")}</h1>
        <div className="mx-auto w-full max-w-xl">
          <EmptyState
            icon={<AlertCircle className="text-danger" aria-hidden="true" />}
            title={t("replay.invalid")}
            description={t("replay.invalidHelp")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/timer" className={cn(buttonClass("primary", "md"), "max-sm:px-3")}>
                  <Timer className="text-sm" aria-hidden="true" />
                  {t("replay.openTimer")}
                </Link>
                <Link
                  href="/learn/solve"
                  className={buttonClass("secondary", "md")}
                >
                  <Puzzle className="text-sm" aria-hidden="true" />
                  {t("replay.openSolver")}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const eventLabel = timerEventLabel(link.eventId, language);
  const result =
    link.penalty === "DNF"
      ? "DNF"
      : link.elapsedMs === null
        ? "—"
        : formatSolveTime(
            link.elapsedMs + (link.penalty === "+2" ? 2000 : 0),
          ) + (link.penalty === "+2" ? "+" : "");
  const isVideo = link.source === "video";
  const tps =
    !isVideo && checked.status === "ok" && link.elapsedMs && link.elapsedMs > 0
      ? (checked.moves / (link.elapsedMs / 1000)).toFixed(2)
      : null;
  const solutionText = link.steps ?? recoveredSteps ?? link.solution;
  const timerHref = buildTimerPath(link.eventId, link.scramble);

  const copyWithToast = async (text: string, successKey: string) => {
    if (await copyText(text)) toast.success(t(successKey));
    else toast.error(t("common.error.unknown"));
  };

  const shareReplay = () => {
    const url = `${publicOrigin()}${window.location.pathname}${window.location.search}${window.location.hash}`;
    void shareOrCopy({
      title: `${t("replay.shareTitle")} · ${eventLabel} ${result}`,
      url,
    }).then(outcome => {
      if (outcome === "copied") toast.success(t("replay.linkCopied"));
      if (outcome === "failed") toast.error(t("common.error.unknown"));
    });
  };

  const resultTone =
    link.penalty === "DNF"
      ? "bg-danger-soft"
      : link.penalty === "+2"
        ? "bg-warning-soft"
        : "bg-primary-soft";

  return (
    <div className={pageContainerClass("default")}>
      <PageHeader
        eyebrow={
          <>
            <span>{eventLabel}</span>
            {link.frame === "wca" ? (
              <span className="text-ink">· {t("replay.wcaFrame")}</span>
            ) : null}
          </>
        }
        title={t("replay.title")}
        compactOnMobile
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="max-sm:px-3"
              icon={<Share2 className="text-sm" aria-hidden="true" />}
              onClick={shareReplay}
            >
              {t("replay.share")}
            </Button>
            <Link href={timerHref} className={buttonClass("primary", "md")}>
              <Timer className="text-sm" aria-hidden="true" />
              {t("replay.tryScramble")}
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: sticky interactive 3D replay stage */}
        <section
          aria-label={t("replay.cube")}
          className="flex flex-col gap-4 rounded-card bg-surface p-4 sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          <h2 className="sr-only">{t("replay.cube")}</h2>
          {/* Hàng/cột minmax(0,1fr) để khung 3D co lại được sau khi phóng to rồi thu nhỏ (canvas không được đẩy giãn lưới). */}
          <div className="grid h-72 w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-panel sm:h-80 lg:h-96 [&>*]:w-full">
            {checked.status === "ok" ? (
              <PuzzleScramblePreview
                eventId={link.eventId}
                scramble={link.scramble}
                language={language}
                animationAlg={checked.normalized}
                animationRunId={runId}
                wcaFrame={link.frame === "wca"}
                only3d
              />
            ) : (
              <div
                className="flex flex-col items-center gap-3 text-sm text-muted"
                role="status"
              >
                <Spinner className="size-6" />
                <span>{t("common.loading")}</span>
              </div>
            )}
          </div>
          <Button
            variant="primary"
            size="lg"
            type="button"
            className="w-full"
            disabled={checked.status !== "ok"}
            icon={
              runId > 0 ? (
                <RotateCcw className="text-base" aria-hidden="true" />
              ) : (
                <Play className="text-base" aria-hidden="true" />
              )
            }
            onClick={() => setRunId(value => value + 1)}
          >
            {runId > 0 ? t("timer.restart") : t("timer.playSolution")}
          </Button>
        </section>

        {/* Right: metrics, scramble, and phase-split solution */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
          <section aria-label={t("replay.stats")} className="@container">
            <h2 className="sr-only">{t("replay.stats")}</h2>
            {/* Khung hẹp: thời gian chiếm một hàng, số nước và TPS chia đôi hàng sau. */}
            <dl className={cn("m-0 grid grid-cols-2 gap-2 sm:gap-3", !isVideo && "@[22rem]:grid-cols-[repeat(3,minmax(max-content,1fr))]")}>
              <div className={cn("col-span-2 flex flex-col-reverse rounded-card p-[min(1rem,4cqw)] @[22rem]:col-span-1 sm:p-5", resultTone)}>
                <dt className="mt-1 text-xs font-semibold text-muted">
                  {t("replay.result")}
                </dt>
                <dd className={statValueClass}>{result}</dd>
              </div>
              <div className={cn("flex flex-col-reverse rounded-card bg-surface p-[min(1rem,4cqw)] sm:p-5", isVideo && "col-span-2 @[22rem]:col-span-1")}>
                <dt className="mt-1 text-xs font-semibold text-muted">
                  {t(isVideo ? "analysis.videoNotationLabel" : "timer.moves")}
                </dt>
                <dd className={statValueClass}>
                  {checked.status === "ok" ? String(checked.moves) : "—"}
                </dd>
              </div>
              {isVideo ? null : <div className="flex flex-col-reverse rounded-card bg-surface p-[min(1rem,4cqw)] sm:p-5">
                <dt className="mt-1 text-xs font-semibold text-muted">
                  {t("timer.tps")}
                </dt>
                <dd className={statValueClass}>{tps ?? "—"}</dd>
              </div>}
            </dl>
            {isVideo ? (
              <p className="mb-0 mt-2 text-sm text-muted">
                {link.elapsedMs !== null ? <>{t("analysis.videoMarkedDuration")}: {formatSolveTime(link.elapsedMs)} · </> : null}
                {t("replay.videoNote")}
              </p>
            ) : null}
          </section>

          <PhoneCollapse title={t("replay.scramble")}>
            <SectionCard
              title={t("replay.scramble")}
              actions={
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  icon={<Copy className="text-xs" aria-hidden="true" />}
                  onClick={() =>
                    void copyWithToast(link.scramble, "timer.scrambleCopied")
                  }
                >
                  {t("timer.copyScramble")}
                </Button>
              }
            >
              <p className="m-0 break-words rounded-panel bg-surface-2 px-4 py-3 font-mono text-sm leading-relaxed text-ink">
                {link.scramble}
              </p>
            </SectionCard>
          </PhoneCollapse>

          <SectionCard
            title={t("replay.solution")}
            actions={
              <Button
                type="button"
                variant="soft"
                size="sm"
                icon={<Copy className="text-xs" aria-hidden="true" />}
                onClick={() =>
                  void copyWithToast(solutionText, "replay.solutionCopied")
                }
              >
                {t("replay.copySolution")}
              </Button>
            }
          >
            <SolutionSteps
              text={solutionText}
              ariaLabel={t("replay.solution")}
              columns
            />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
