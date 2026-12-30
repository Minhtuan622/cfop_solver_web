import { MoveChip, moveStateAt } from "@/components/common/MoveChip";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { MoreHorizontal } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsSheet } from "@/components/common/OptionsSheet";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { ChevronLeftIcon as ChevronLeft, ChevronRight } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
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
  // Điện thoại thấp: đưa lưu ý, các nước và Lùi/Tiếp lên đầu thẻ để thấy cùng khối mà không phải cuộn.
  const shortPhone = useMediaQuery("(max-width: 639px) and (max-height: 699px)");
  const [moreOpen, setMoreOpen] = useState(false);
  const section = useRef<HTMLElement>(null);
  // Điện thoại: bấm "Giải" khi đang cuộn ở đáy trang, nên đưa khối về đầu màn hình.
  useEffect(() => {
    if (phone) section.current?.closest("[data-follow]")?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [phone]);
  const moves = useRef<HTMLOListElement>(null);
  // Bước dài (CFOP) thì dãy nước cuộn trong khung: giữ nước đang làm trong tầm mắt.
  useEffect(() => {
    const list = moves.current;
    const chip = list?.children[cursor - (steps[activeIndex]?.start ?? 0) - 1] as HTMLElement | undefined;
    if (!list || !chip || list.scrollHeight <= list.clientHeight) return;
    // Keep only the list scrolling, never scroll the whole follow-along
    // workspace when a phase is selected or a move wraps to a new row.
    const bounds = list.getBoundingClientRect();
    const current = chip.getBoundingClientRect();
    if (current.top < bounds.top) list.scrollTop += current.top - bounds.top;
    else if (current.bottom > bounds.bottom) list.scrollTop += current.bottom - bounds.bottom;
  }, [cursor, activeIndex, steps]);
  const step = steps[activeIndex];
  if (!step) return null;
  const finished = total > 0 && cursor >= total;
  const percent = total ? Math.round((cursor / total) * 100) : 0;
  const prev = steps[activeIndex - 1];
  const next = steps[activeIndex + 1];

  // Điện thoại: nút nằm cùng hàng với "Bước i / n" để thẻ thấp, khối và nút Tiếp cùng một màn hình.
  const header = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:items-start">
        <p className="mb-1 text-xs font-semibold text-muted">
          {chunkedSummary
            ? chunkedSummary
            : t("solverWizard.follow.stepOf", {
                index: activeIndex + 1,
                total: steps.length,
                count: step.moves.length,
              })}
        </p>
        {steps.length > 1 ? (
          <Select
            aria-label={t("solverWizard.follow.chooseStep")}
            value={String(activeIndex)}
            onChange={event => {
              const chosen = steps[Number(event.target.value)];
              // Cursor at a phase's start belongs to the prior phase.
              // Use the first move just like the existing phase arrows.
              if (chosen) onSeek(chosen.start + 1);
            }}
            className="col-span-2 row-start-2 min-w-0 sm:col-span-1 short:sm:col-span-2"
            buttonClassName="min-h-11 min-w-0 text-base font-semibold [&>span:first-child]:min-w-0 [&>span:first-child]:truncate"
          >
            {steps.map((item, index) => (
              <option key={`${item.key}-${index}`} value={String(index)}>{item.title}</option>
            ))}
          </Select>
        ) : (
          <h2 className="col-span-2 row-start-2 mb-0 text-xl font-semibold tracking-tight text-ink sm:col-span-1 short:sm:col-span-2">{step.title}</h2>
        )}
      <div className="col-start-2 row-start-1 flex items-center gap-1 sm:row-span-2 short:sm:row-span-1">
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
  );
  const progress = (
    <ProgressBar value={percent} label={t("solverWizard.follow.progress")} className="w-full" />
  );
  // Điện thoại đủ cao: các nước và Lùi/Tiếp dính chung ngay trên thanh tab. Màn thấp thì không dính, vì khối dính sẽ phủ lên ô chọn bước; thay vào đó dãy nước thu còn một hàng.
  const controls = (
    <div className="flex flex-col gap-3 sm:gap-4 short:sm:gap-2 [@media(max-width:639px)_and_(min-height:700px)]:sticky max-sm:bottom-tabbar max-sm:z-10 max-sm:-mx-4 max-sm:rounded-b-card max-sm:bg-surface max-sm:px-4 max-sm:py-2">
      <ol ref={moves} className="m-0 flex list-none flex-wrap gap-2 p-0 max-sm:max-h-[6.25rem] max-sm:overflow-y-auto short:sm:overflow-y-auto [@media(max-width:639px)_and_(max-height:699px)]:!max-h-[3.25rem] short:sm:!max-h-[3.25rem]" data-testid="follow-moves">
        {step.moves.map((move, index) => {
          const position = step.start + index + 1;
          return (
            <li key={position}>
              <MoveChip size="lg" state={moveStateAt(position, cursor)} onClick={() => onSeek(position)}>
                {move}
              </MoveChip>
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
            <p className="mb-0 text-sm text-muted max-sm:hidden">{t("solverWizard.follow.start")}</p>
          ) : null}
          <div className="flex gap-2">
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
    </div>
  );

  return (
    <section ref={section} className="flex min-w-0 flex-col gap-3 rounded-card bg-surface p-4 sm:gap-4 sm:p-6 short:sm:gap-2 short:sm:p-3 [@media(max-width:639px)_and_(max-height:699px)]:gap-2 [@media(max-width:639px)_and_(max-height:699px)]:p-3 max-md:[&_button]:scroll-mb-24 short:[&_button]:scroll-mb-24" aria-label={t("solverWizard.step.follow")}>
      {shortPhone ? (
        <>
          {notice}
          {controls}
          {header}
          {progress}
        </>
      ) : (
        <>
          {header}
          {notice}
          {progress}
          {controls}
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
