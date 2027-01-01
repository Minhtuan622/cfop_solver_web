import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import type { FeedSolveDetails } from "@shared/feed";
import { FEED_SOLVE_SAFE_TEXT, FEED_SOLVE_SCRAMBLE_MAX, FEED_SOLVE_SOLUTION_MAX, feedSolveResultMs, feedSolveSource } from "@shared/feed";
import { isTimerEventId } from "@shared/timerEvents";
import { Button } from "@/components/ui/Button";
import { Timer, X } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioButtons";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildReplayPath } from "@/lib/replayLink";
import { isFmcEntry, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { buildTimerPath } from "@/lib/timerLink";
import { feedEventLabel, feedRelativeTime, feedTime } from "../lib/feedFormat";

/** "9.84", "11.84+" khi bị +2, "DNF(9.84)" khi DNF. */
export function feedSolveLabel(solve: Pick<FeedSolveDetails, "elapsedMs" | "penalty">) {
  const result = feedSolveResultMs(solve);
  if (result === null) return `DNF(${feedTime(solve.elapsedMs)})`;
  return solve.penalty === "+2" ? `${feedTime(result)}+` : feedTime(result);
}

/** Lần giải trong lịch sử đủ điều kiện gắn vào bài: có scramble, không phải FMC hay Multi-Blind. */
export function solveFromHistory(entry: SolveHistoryEntry): FeedSolveDetails | null {
  if (entry.deletedAt || entry.inputKind !== "scramble" || isFmcEntry(entry) || entry.multiBlind) return null;
  const scramble = entry.input.replace(/\s+/g, " ").trim();
  const solution = entry.solution.replace(/\s+/g, " ").trim();
  if (!scramble || scramble.length > FEED_SOLVE_SCRAMBLE_MAX || !FEED_SOLVE_SAFE_TEXT.test(scramble)) return null;
  const okSolution = solution.length <= FEED_SOLVE_SOLUTION_MAX && FEED_SOLVE_SAFE_TEXT.test(solution);
  const eventId = isTimerEventId(entry.eventId) ? entry.eventId : "333";
  const elapsedMs = Math.max(0, Math.round(entry.elapsedMs));
  const source = feedSolveSource(entry.source, entry.eventId, elapsedMs);
  // A malformed video entry must not be shared as an ordinary measured solve.
  if (entry.source === "video" && source !== "video") return null;
  return {
    eventId,
    elapsedMs,
    penalty: entry.penalty === "+2" || entry.penalty === "DNF" ? entry.penalty : "none",
    scramble,
    solution: okSolution ? solution : "",
    moves: okSolution ? Math.max(0, Math.round(entry.moves)) : 0,
    // Mỗi chặng tính từ mốc trước tới mốc của nó, để người xem thấy Cross, F2L, OLL, PLL mất bao lâu.
    splits: source === "video" ? [] : entry.phaseSplits.slice(0, 8).map((split, index, list) => ({
      phase: String(split.phase).slice(0, 16),
      ms: Math.max(0, Math.round(split.markedAtMs - (index ? list[index - 1]!.markedAtMs : 0))),
    })),
    ...(source ? { source } : {}),
  };
}

/** Thẻ lần giải trong bài: thời gian, scramble, các chặng và chỗ xem lại hay thử lại scramble. */
export function FeedSolveCard({ solve, compact = false, replyTo }: {
  solve: FeedSolveDetails;
  compact?: boolean;
  /** Bài đang chứa lần giải này: nút thử scramble thành "Giải cùng" và giờ quay về đúng bài. */
  replyTo?: number;
}) {
  const { language, t } = useLanguage();
  const penalty = solve.penalty === "none" ? "none" : solve.penalty;
  const isVideo = solve.source === "video";
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-lg text-primary" aria-hidden="true">
          <Timer />
        </span>
        <div className="min-w-0 flex-1 basis-32">
          <p className="m-0 text-sm text-ink">{t("feed.solve.title", { event: feedEventLabel(solve.eventId, language) })}
            {solve.source ? <> · {t(isVideo ? "feed.solve.videoSource" : "feed.solve.smartCubeSource")}</> : null}
            {solve.askFeedback ? <> · <span className="font-semibold text-primary">{t("feed.reply.wantsFeedback")}</span></> : null}</p>
          <p className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{feedSolveLabel(solve)}</p>
        </div>
        {solve.moves > 0 && solve.solution ? (
          <span className="ml-auto shrink-0 text-xs text-muted tabular-nums">{t(isVideo ? "analysis.videoTurns" : "feed.solve.moves", { count: solve.moves })}</span>
        ) : null}
      </div>
      {isVideo ? (
        <p className="m-0 text-xs text-muted">{t("analysis.videoMarkedDuration")}: {feedTime(solve.elapsedMs)} · {t("feed.solve.videoNote")}</p>
      ) : null}
      {!isVideo && solve.splits.length ? (
        <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
          {solve.splits.map((split, index) => (
            <span key={index}>
              <span className="font-medium text-ink">{split.phase}</span> {feedTime(split.ms)}
            </span>
          ))}
        </p>
      ) : null}
      {compact ? null : (
        <>
          <p className="m-0 break-words font-mono text-xs leading-relaxed text-ink"><ScrambleMoves scramble={solve.scramble} /></p>
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {solve.solution ? (
              <Link
                href={buildReplayPath({ eventId: solve.eventId, input: solve.scramble, solution: solve.solution, elapsedMs: solve.elapsedMs, penalty,
                  ...(solve.source === "smartcube" || isVideo ? { frame: "wca" as const, source: solve.source } : {}) })}
                className="font-medium text-primary hover:underline"
              >
                {t("feed.solve.replay")}
              </Link>
            ) : null}
            <Link href={replyTo ? `${buildTimerPath(solve.eventId, solve.scramble)}&post=${replyTo}` : buildTimerPath(solve.eventId, solve.scramble)} className="font-medium text-primary hover:underline">
              {t(replyTo ? "feed.reply.join" : "feed.solve.tryScramble")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

/** Nút cạnh nút thêm ảnh để mở danh sách lần giải. */
export function SolveToggle({ active, disabled, onToggle }: { active: boolean; disabled?: boolean; onToggle: () => void }) {
  const { t } = useLanguage();
  return (
    <Button type="button" variant="ghost" size="sm" aria-pressed={active} disabled={disabled} onClick={onToggle} title={t(active ? "feed.solve.remove" : "feed.solve.add")}>
      <Timer className="text-base" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t(active ? "feed.solve.remove" : "feed.solve.add")}</span>
    </Button>
  );
}

const PICK_LIMIT = 12;

/** Chọn một lần giải gần đây trong lịch sử bấm giờ; đã chọn thì hiện thẻ xem trước kèm nút bỏ. */
export function SolveDraftPicker({
  value,
  onChange,
  disabled,
}: {
  value: FeedSolveDetails | null;
  onChange: (solve: FeedSolveDetails | null) => void;
  disabled?: boolean;
}) {
  const { language, t } = useLanguage();
  const [limit, setLimit] = useState(PICK_LIMIT);
  const entries = useMemo(
    () => readSolveHistory()
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .flatMap(entry => {
        const solve = solveFromHistory(entry);
        return solve ? [{ entry, solve }] : [];
      }),
    [],
  );

  if (value)
    return (
      <div className="relative">
        <FeedSolveCard solve={value} compact />
        <IconButton
          type="button"
          label={t("feed.solve.remove")}
          icon={<X className="text-base" aria-hidden="true" />}
          className="absolute right-2 top-2 size-8 text-muted hover:bg-surface-3 hover:text-ink"
          disabled={disabled}
          onClick={() => onChange(null)}
        />
      </div>
    );

  return (
    <fieldset className="m-0 flex flex-col gap-1 rounded-xl bg-surface-2 p-2" disabled={disabled}>
      <legend className="sr-only">{t("feed.solve.pick")}</legend>
      <p className="m-0 px-2 pb-1 pt-1 text-sm font-medium text-ink">{t("feed.solve.pick")}</p>
      {entries.length ? (
        <ul className="m-0 flex max-h-72 list-none flex-col overflow-y-auto p-0">
          {entries.slice(0, limit).map(({ entry, solve }) => (
            <li key={entry.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-ink transition-colors hover:bg-surface-3"
                onClick={() => onChange(solve)}
              >
                <span className="w-16 shrink-0 font-semibold tabular-nums">{feedSolveLabel(solve)}</span>
                {solve.source === "video" ? (
                  <span className="min-w-0 flex-1 text-muted">
                    <span className="block truncate">{feedEventLabel(solve.eventId, language)} · {t("feed.solve.videoSource")}</span>
                    <span className="block text-xs">{t("analysis.videoMarkedDuration")}: {feedTime(solve.elapsedMs)}</span>
                  </span>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-muted">{feedEventLabel(solve.eventId, language)}
                    {solve.source === "smartcube" ? <> · {t("feed.solve.smartCubeSource")}</> : null}</span>
                )}
                <span className="shrink-0 text-xs text-muted">{feedRelativeTime(entry.createdAt, language)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 px-2 pb-2 text-sm text-muted">{t("feed.solve.empty")}</p>
      )}
      {entries.length > limit ? (
        <Button type="button" variant="link" size="plain" className="self-start px-2 pb-1 text-sm" onClick={() => setLimit(current => current + PICK_LIMIT)}>
          {t("feed.solve.more")}
        </Button>
      ) : null}
    </fieldset>
  );
}
