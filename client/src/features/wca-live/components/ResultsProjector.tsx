import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RoundButton } from "@/components/ui/DesignSystem";
import { ChevronLeftIcon, ChevronRight, Pause, Play } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/StudioFeedback";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import type { WcaLiveRoundResults, WcaLiveRow } from "@shared/wcaLive";
import { boardFit, countryName, hasResult, liveRowKeys, liveStats, pageOf, rankTone, type BoardFit, type LiveStat } from "../lib/liveTable";
import { AttemptText, StatValue } from "./LiveValues";
import { rowLabel, useLiveRowSheet } from "./LiveRowSheet";

// Venue screens, like WCA Live's projector: pages that fit the screen, each held 10 s.
const PAGE_MS = 10_000;
const FADE_MS = 600;

/** Đo khung chứa bảng, quy về cỡ chữ gốc 16px để người phóng chữ cũng được tính đúng số hàng. */
function useBoardSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => {
      const unit = (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
      setSize({ width: node.clientWidth / unit, height: node.clientHeight / unit });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

export function ResultsProjector({ data, eventId }: { data: WcaLiveRoundResults; eventId: string }) {
  const { t } = useLanguage();
  const { ref, size } = useBoardSize();
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [firstRow, setFirstRow] = useState(0);
  const [visible, setVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const sheet = useLiveRowSheet(data, eventId);
  const allKeys = liveRowKeys(data.rows);
  const rows = data.rows.map((row, i) => ({ row, key: allKeys[i]! })).filter(item => hasResult(item.row));
  const fit = boardFit(size.width, size.height, data.attemptCount, data.rows);
  const perPage = fit.rows;
  const { page, pageCount } = pageOf(firstRow, perPage, rows.length);
  const goTo = (next: number) => setFirstRow(((next + pageCount) % pageCount) * perPage);

  // Trang, số hàng mỗi trang hay số trang đổi giữa lúc đang mờ thì hiện lại ngay rồi đếm lại từ đầu.
  useEffect(() => {
    setVisible(true);
    if (pageCount <= 1 || paused) return;
    const hide = calm ? 0 : window.setTimeout(() => setVisible(false), PAGE_MS - FADE_MS);
    const next = window.setTimeout(() => {
      setFirstRow(((page + 1) % pageCount) * perPage);
      setVisible(true);
    }, PAGE_MS);
    return () => {
      window.clearTimeout(hide);
      window.clearTimeout(next);
    };
  }, [page, pageCount, perPage, paused, calm]);

  const stats = liveStats(data.attemptCount, data.sortBy, eventId);
  const pageRows = rows.slice(page * perPage, page * perPage + perPage);
  const fade = { opacity: visible ? 1 : 0, transitionDuration: `${calm ? 0 : FADE_MS}ms` };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={ref} className={cn("min-h-0 flex-1", fit.kind === "compact" ? "overflow-y-auto" : "overflow-hidden")}>
        {rows.length === 0 ? (
          <EmptyState compact title={t("live.empty")} />
        ) : fit.kind === "compact" ? (
          <CompactBoard
            rows={pageRows}
            stats={fit.bothStats ? stats : stats.slice(0, 1)}
            large={fit.large}
            fade={fade}
            // Đang đọc một người hay đi bằng bàn phím trong bảng thì dừng lật trang, kẻo hàng biến mất dưới tay.
            onHold={() => setPaused(true)}
            onOpen={(key, opener) => {
              setPaused(true);
              sheet.open(key, opener);
            }}
          />
        ) : (
          <FullBoard rows={pageRows} stats={stats} attemptCount={data.attemptCount} fit={fit} fade={fade} />
        )}
      </div>
      <div className="flex min-h-11 shrink-0 items-center justify-between gap-3">
        {pageCount > 1 ? (
          <>
            <p className="m-0 min-w-0 text-sm tabular-nums text-muted stage:text-lg">
              {t("live.page.rows", { from: page * perPage + 1, to: page * perPage + pageRows.length, total: rows.length })}
              <span className="max-sm:hidden"> · {t("live.page.of", { page: page + 1, total: pageCount })}</span>
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <RoundButton label={t("live.page.prev")} icon={<ChevronLeftIcon aria-hidden="true" />} onClick={() => goTo(page - 1)} />
              <RoundButton
                label={t(paused ? "live.page.resume" : "live.page.pause")}
                icon={paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                onClick={() => setPaused(value => !value)}
              />
              <RoundButton label={t("live.page.next")} icon={<ChevronRight aria-hidden="true" />} onClick={() => goTo(page + 1)} />
            </div>
          </>
        ) : null}
      </div>
      {sheet.node}
    </div>
  );
}

type BoardRow = { row: WcaLiveRow; key: string };
type Fade = { opacity: number; transitionDuration: string };

function useStatLabel() {
  const { t } = useLanguage();
  return (stat: LiveStat) => t(stat.key === "average" ? "live.col.average" : "live.col.best");
}

function FullBoard({
  rows,
  stats,
  attemptCount,
  fit,
  fade,
}: {
  rows: BoardRow[];
  stats: LiveStat[];
  attemptCount: number;
  fit: Extract<BoardFit, { kind: "board" }>;
  fade: Fade;
}) {
  const { t, language } = useLanguage();
  const statLabel = useStatLabel();
  const cell = "px-4 last:pr-0";
  return (
    <table className="w-full text-left text-3xl" style={{ tableLayout: "fixed", zoom: fit.scale }}>
      <colgroup>
        <col className="w-24" />
        <col className={fit.country ? "w-[24%]" : "w-[30%]"} />
        {fit.country ? <col className="w-[15%]" /> : null}
        {Array.from({ length: attemptCount }, (_, i) => (
          <col key={i} />
        ))}
        {stats.map(stat => (
          <col key={stat.key} className="w-44" />
        ))}
      </colgroup>
      <thead>
        <tr className="h-12 text-xl text-muted">
          <th scope="col" className="pr-4 text-right font-semibold">#</th>
          <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.name")}</th>
          {fit.country ? <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.country")}</th> : null}
          {Array.from({ length: attemptCount }, (_, i) => (
            <th key={i} scope="col" className={cn(cell, "text-right font-semibold")}>
              {i + 1}
            </th>
          ))}
          {stats.map(stat => (
            <th key={stat.key} scope="col" className={cn(cell, "text-right font-semibold")}>
              {statLabel(stat)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="transition-opacity ease-out" style={fade} data-testid="live-board-rows">
        {rows.map(({ row, key }) => (
          <tr key={key} className="h-16 odd:bg-surface-2/60">
            <td className={cn("pr-4 text-right tabular-nums", rankTone(row))}>{row.position ?? ""}</td>
            <td className={cn(cell, "truncate font-medium")} translate="no" title={row.name}>
              {!fit.country && row.countryIso2 ? <span title={countryName(row.countryIso2, language)}>{flagEmoji(row.countryIso2)} </span> : null}
              {row.name}
            </td>
            {fit.country ? (
              <td className={cn(cell, "truncate text-2xl text-muted")}>
                {row.countryIso2 ? (
                  <>
                    <span className="text-3xl">{flagEmoji(row.countryIso2)}</span> {countryName(row.countryIso2, language)}
                  </>
                ) : null}
              </td>
            ) : null}
            {row.attempts.map((attempt, i) => (
              <td key={i} className={cn(cell, "whitespace-nowrap text-right tabular-nums text-muted")}>
                <AttemptText attempt={attempt} />
              </td>
            ))}
            {stats.map((stat, i) => (
              <td key={stat.key} className={cn(cell, "whitespace-nowrap text-right tabular-nums", i === 0 && "font-bold")}>
                <StatValue row={row} stat={stat} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Màn hẹp hoặc thấp: hạng, tên, kết quả; bấm vào tên để xem đủ tên, quốc gia và từng lượt. */
function CompactBoard({
  rows,
  stats,
  large,
  fade,
  onHold,
  onOpen,
}: {
  rows: BoardRow[];
  stats: LiveStat[];
  large: boolean;
  fade: Fade;
  onHold: () => void;
  onOpen: (key: string, opener: HTMLElement) => void;
}) {
  const { t } = useLanguage();
  const statLabel = useStatLabel();
  return (
    <table className={cn("w-full text-left", large ? "text-xl" : "text-base")}>
      <thead>
        <tr className={cn("whitespace-nowrap text-sm text-muted", large ? "h-10" : "h-8")}>
          <th scope="col" className="w-10 px-1.5 text-right font-semibold">#</th>
          <th scope="col" className="px-2 font-semibold">{t("live.col.name")}</th>
          {stats.map(stat => (
            <th key={stat.key} scope="col" className="px-2 text-right font-semibold">
              {statLabel(stat)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="transition-opacity ease-out" style={fade} data-testid="live-board-rows">
        {rows.map(({ row, key }) => (
          <tr key={key} className={cn("odd:bg-surface-2/60", large ? "h-14" : "h-11")}>
            <td className={cn("w-10 px-1.5 text-right tabular-nums", rankTone(row))}>{row.position ?? ""}</td>
            <td className="w-full max-w-0 px-2 font-medium" translate="no">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={rowLabel(row, t)}
                onFocus={onHold}
                onClick={event => onOpen(key, event.currentTarget)}
                className="flex h-11 w-full items-center gap-1.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                {row.countryIso2 ? <span aria-hidden="true">{flagEmoji(row.countryIso2)}</span> : null}
                <span className="min-w-0 truncate">{row.name}</span>
                <ChevronRight className="shrink-0 text-xs text-muted" aria-hidden="true" />
              </button>
            </td>
            {stats.map((stat, i) => (
              <td key={stat.key} className={cn("whitespace-nowrap px-2 text-right tabular-nums", i === 0 && "font-bold")}>
                <StatValue row={row} stat={stat} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
