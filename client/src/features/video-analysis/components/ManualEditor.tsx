import { ErrorNote } from "@/components/ui/ErrorNote";
import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { TimerReset, Undo2, X } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { isFlagged } from "../lib/flaggedMoves";
import { MAX_SESSION_MOVES, movePointAllowed, type ManualSession, type SessionAction } from "../lib/manualSession";
import { parseMoveInput } from "../lib/moveInput";
import type { ReconstructedMove } from "../lib/reconstruction";
import { MovePad } from "./MovePad";

type Props = {
  moves: readonly ReconstructedMove[];
  dispatch: (action: SessionAction) => boolean | void;
  /** Thời điểm hiện tại của video, dùng khi thêm nước mới. */
  nowMs: () => number;
  /** Mốc đang xem, hiện cạnh ô nhập; null khi không có video. */
  timeMs?: number | null;
  onSelect: (index: number | null) => void;
  /** Present only when a local player can supply an explicit review point. */
  pointMarks?: Pick<ManualSession, "startMs" | "endMs">;
  /** A caller may retain uncommitted text while this editor is temporarily hidden. */
  moveInputDraft?: { text: string; onChange: (text: string) => void };
};

/** Sửa tay: sửa/xoá từng nước, thêm nước mới tại thời điểm đang xem. Ẩn mặc định, mở từ menu ⋯. */
export function ManualEditor({ moves, dispatch, nowMs, timeMs = null, onSelect, moveInputDraft, pointMarks }: Props) {
  const { t } = useLanguage();
  const [localText, setLocalText] = useState("");
  const [pointError, setPointError] = useState(false);
  const canMarkPoint = pointMarks !== undefined && timeMs !== null && Number.isFinite(timeMs);
  const markPoint = (index: number) => {
    if (!canMarkPoint || !pointMarks) return;
    const ms = nowMs();
    if (!movePointAllowed(moves, pointMarks, index, ms)) { setPointError(true); return; }
    const point = Math.round(ms);
    if (moves[index].startMs === point && moves[index].endMs === point) { setPointError(false); return; }
    setPointError(dispatch({ type: "markMovePoint", index, ms }) === false);
  };
  const text = moveInputDraft?.text ?? localText;
  const setText = moveInputDraft?.onChange ?? setLocalText;
  const parsed = parseMoveInput(text);
  const remaining = MAX_SESSION_MOVES - moves.length;
  const overCapacity = remaining <= 0 || parsed.moves.length > remaining;
  const add = (list: readonly string[]) => {
    if (!list.length || list.length > remaining) return false;
    return dispatch({ type: "addMoves", moves: list, ms: nowMs() }) !== false;
  };
  const commit = () => {
    if (!parsed.invalid.length && add(parsed.moves)) setText("");
  };
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    }
  };
  return (
    <div className="space-y-4 rounded-card bg-surface-2 p-4" data-testid="video-editor">
      <div className="space-y-2">
        <label className="block text-sm font-medium" htmlFor="video-moves">
          {t("video.moveInput")}
        </label>
        {timeMs !== null ? <p className="m-0 text-xs tabular-nums text-muted">{t("video.addAt", { time: formatSolveTime(timeMs) })}</p> : null}
        <div className="flex gap-2">
          <Input id="video-moves" value={text} placeholder={t("video.moveInputPlaceholder")} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={event => setText(event.target.value)} onKeyDown={onKey} />
          <Button type="button" variant="primary" className="min-h-11 min-w-11" disabled={!parsed.moves.length || parsed.invalid.length > 0 || overCapacity} onClick={commit}>
            {t("video.add")}
          </Button>
        </div>
        {parsed.invalid.length ? <ErrorNote>{t("video.invalidMoves", { moves: parsed.invalid.join(" ") })}</ErrorNote> : null}
        {overCapacity ? <ErrorNote>{t("video.issue.tooManyMoves")}</ErrorNote> : null}
        <MovePad disabled={remaining <= 0} onMove={move => add([move])} />
      </div>
      {canMarkPoint && moves.length > 0 ? <p className="text-xs text-muted">{t("video.markMovePointHint")}</p> : null}
      {canMarkPoint && pointError ? <ErrorNote>{t("video.markMovePointError")}</ErrorNote> : null}
      <ol className="max-h-72 space-y-1 overflow-auto short:max-h-40">
        {moves.map((item, index) => (
          <li key={`${index}-${item.move}-${item.endMs}`} className={`flex items-center gap-2 rounded-field bg-surface px-2 py-1 ${isFlagged(item) ? "border-l-2 border-warning" : ""}`}>
            <span className="w-6 text-right text-xs tabular-nums text-muted">{index + 1}</span>
            <Input
              aria-label={t("video.editMove", { index: index + 1 })}
              defaultValue={item.move}
              className="!w-16 !px-2 !py-1 min-h-11"
              onFocus={() => onSelect(index + 1)}
              onBlur={event => {
                const next = parseMoveInput(event.target.value);
                if (next.moves.length === 1 && !next.invalid.length && next.moves[0] !== item.move) {
                  if (dispatch({ type: "editMove", index, move: next.moves[0] }) === false) event.target.value = item.move;
                } else {
                  event.target.value = item.move;
                }
              }}
            />
            <span className="text-xs tabular-nums text-muted">{formatSolveTime(item.endMs)}</span>
            {canMarkPoint ? <Button type="button" size="xs" variant="ghost" className="ml-auto min-h-11 min-w-11 shrink-0"
              aria-label={t("video.markMovePoint", { index: index + 1 })} title={t("video.markMovePoint", { index: index + 1 })}
              onClick={() => markPoint(index)}><TimerReset className="h-4 w-4" aria-hidden /></Button> : null}
            <Button type="button" size="xs" variant="ghost" className={`${canMarkPoint ? "" : "ml-auto"} min-h-11 min-w-11 shrink-0`} aria-label={t("video.removeMove", { index: index + 1 })} onClick={() => dispatch({ type: "removeMove", index })}>
              <X className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      <div>
        <Button type="button" size="sm" variant="soft" className="min-h-11" disabled={!moves.length} onClick={() => dispatch({ type: "removeLast" })}>
          <Undo2 className="h-4 w-4" aria-hidden />
          {t("video.undoMove")}
        </Button>
      </div>
    </div>
  );
}
