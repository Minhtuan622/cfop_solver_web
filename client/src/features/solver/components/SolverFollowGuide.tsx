import { useState, type ReactNode } from "react";
import { MoreHorizontal } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsSheet } from "@/components/common/OptionsSheet";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { ChevronLeftIcon as ChevronLeft, ChevronRight } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { FollowStep } from "../lib/followSteps";
import { SolverDetails } from "./SolverDetails";

/**
 * Thẻ "Làm theo": một bước một lần, nước đã làm / nước vừa chạy / nước chưa tới,
 * nút Lùi và Tiếp theo từng nước. Hoạt ảnh 3D nằm ở khung bên cạnh, dùng chung con trỏ.
 */
export function SolverFollowGuide({
  steps,
  activeIndex,
  cursor,
  total,
  chunkedSummary,
  onSeek,
  onStep,
  onRestart,
  notice,
  children,
}: {
  steps: readonly FollowStep[];
  activeIndex: number;
  cursor: number;
  total: number;
  /** Lời giải chia nhóm nước (không có giai đoạn): dòng tóm tắt thay cho "Bước i / n". */
  chunkedSummary?: string;
  onSeek: (cursor: number) => void;
  onStep: (delta: number) => void;
  onRestart: () => void;
  /** Lưu ý đặt ngay trên các nước (ví dụ xoay khối trước khi giải). */
  notice?: ReactNode;
  /** Phần mở rộng bên dưới (cả lời giải, báo cáo chi tiết). */
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [moreOpen, setMoreOpen] = useState(false);
  const step = steps[activeIndex];
  if (!step) return null;
  const finished = total > 0 && cursor >= total;
  const percent = total ? Math.round((cursor / total) * 100) : 0;
  const prev = steps[activeIndex - 1];
  const next = steps[activeIndex + 1];

  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4 sm:gap-4 sm:p-6" aria-label={t("solverWizard.step.follow")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold text-muted">
            {chunkedSummary
              ? chunkedSummary
              : t("solverWizard.follow.stepOf", {
                  index: activeIndex + 1,
                  total: steps.length,
                  count: step.moves.length,
                })}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-ink">{step.title}</h2>
        </div>
        <div className="flex items-center gap-1">
          {phone ? (
            <RoundButton
              size="sm"
              label={t("timer.moreOptions")}
              icon={<MoreHorizontal />}
              aria-haspopup="dialog"
              onClick={() => setMoreOpen(true)}
            />
          ) : null}
          <Button
            type="button"
            variant="soft"
            size="xs"
            aria-label={t("solverWizard.follow.prevStep")}
            disabled={!prev}
            onClick={() => prev && onSeek(prev.start + 1)}
          >
            <ChevronLeft className="text-base" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="soft"
            size="xs"
            aria-label={t("solverWizard.follow.nextStep")}
            disabled={!next}
            onClick={() => next && onSeek(next.start + 1)}
          >
            <ChevronRight className="text-base" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {notice}

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-label={t("solverWizard.follow.progress")}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>

      <ol className="m-0 flex list-none flex-wrap gap-2 p-0" data-testid="follow-moves">
        {step.moves.map((move, index) => {
          const position = step.start + index + 1;
          const state = position === cursor ? "current" : position < cursor ? "done" : "todo";
          return (
            <li key={position}>
              <button
                type="button"
                aria-current={state === "current" ? "step" : undefined}
                onClick={() => onSeek(position)}
                className={cn(
                  "grid h-11 min-w-11 place-items-center rounded-xl px-2 font-mono text-lg font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                  state === "current" && "bg-ink text-canvas",
                  state === "done" && "bg-success-soft text-success",
                  state === "todo" && "bg-surface-2 text-ink hover:bg-surface-3"
                )}
              >
                {move}
              </button>
            </li>
          );
        })}
      </ol>

      {finished ? (
        <div className="flex flex-wrap items-center gap-3 rounded-panel bg-success-soft px-4 py-3">
          <strong className="text-success">{t("solverWizard.follow.done")}</strong>
          <Button type="button" variant="soft" size="sm" onClick={onRestart}>
            {t("solverWizard.follow.again")}
          </Button>
        </div>
      ) : (
        <>
          {cursor === 0 ? (
            <p className="mb-0 text-sm text-muted">{t("solverWizard.follow.start")}</p>
          ) : null}
          {/* Điện thoại: Lùi/Tiếp dính ngay trên thanh tab, khỏi cuộn xuống tìm nút sau mỗi nước. */}
          <div className="flex gap-2 max-sm:sticky max-sm:bottom-tabbar max-sm:z-10 max-sm:-mx-4 max-sm:rounded-b-card max-sm:bg-surface max-sm:px-4 max-sm:py-2">
            <Button type="button" variant="soft" size="lg" disabled={cursor <= 0} onClick={() => onStep(-1)}>
              <ChevronLeft className="text-base" aria-hidden="true" />
              {t("solverWizard.follow.back")}
            </Button>
            <Button type="button" variant="primary" size="lg" className="flex-1" onClick={() => onStep(1)}>
              {t("solverWizard.follow.next")}
            </Button>
          </div>
        </>
      )}

      {phone ? (
        <OptionsSheet open={moreOpen} onOpenChange={setMoreOpen} title={t("solverWizard.step.follow")}>
          <OptionsGroup title={t("solverWizard.follow.all")}>{children}</OptionsGroup>
          <OptionsGroup title={t("solverWizard.follow.legend")}>
            <p className="m-0 px-1 text-sm text-muted">{t("solverWizard.follow.legendBody")}</p>
          </OptionsGroup>
        </OptionsSheet>
      ) : (
        <>
          {children}
          <SolverDetails summary={t("solverWizard.follow.legend")}>
            <p className="mb-0 text-sm text-muted">{t("solverWizard.follow.legendBody")}</p>
          </SolverDetails>
        </>
      )}
    </section>
  );
}
