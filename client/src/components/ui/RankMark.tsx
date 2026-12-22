import { cn } from "@/lib/utils";

const MEDAL_DISC: Record<number, string> = {
  1: "bg-medal-gold text-on-medal",
  2: "bg-medal-silver text-on-medal",
  3: "bg-medal-bronze text-on-medal",
};

/** Số thứ hạng ở mọi bảng xếp hạng: ba hạng đầu là đĩa vàng, bạc, đồng; còn lại là số mờ. */
export function RankMark({ rank, className }: { rank: number; className?: string }) {
  return (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums", MEDAL_DISC[rank] ?? "text-muted", className)}>
      {rank}
    </span>
  );
}
