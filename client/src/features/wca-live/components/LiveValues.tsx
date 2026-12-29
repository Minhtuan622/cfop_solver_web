import { cn } from "@/lib/utils";
import type { WcaLiveAttempt, WcaLiveRow } from "@shared/wcaLive";
import { recordClass, type LiveStat } from "../lib/liveTable";

export function RecordTag({ tag, className }: { tag: string | null; className?: string }) {
  if (!tag) return null;
  return (
    <span className={cn("rounded px-1 py-px text-[0.65em] font-bold leading-none", recordClass(tag), className)}>
      {tag}
    </span>
  );
}

export function AttemptText({ attempt }: { attempt: WcaLiveAttempt }) {
  const text = attempt.text ?? "";
  if (!attempt.mark) return <>{text}</>;
  return (
    <span className={cn("font-semibold", attempt.mark === "best" ? "text-success" : "text-danger")}>({text})</span>
  );
}

export function StatValue({ row, stat }: { row: WcaLiveRow; stat: LiveStat }) {
  return (
    <span className="relative inline-flex items-start gap-1">
      {row[stat.key] ?? ""}
      <RecordTag tag={row[stat.recordKey]} className="-mt-1" />
    </span>
  );
}
