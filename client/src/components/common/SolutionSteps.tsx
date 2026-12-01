import { parseSolutionSteps } from "@/lib/solutionSteps";
import { cn } from "@/lib/utils";

/**
 * Lời giải theo từng giai đoạn, gọn như một bảng: mỗi giai đoạn một hàng, tên giai đoạn ở cột trái,
 * các nước đi ở cột phải, hàng chẵn lẻ xen kẽ hai tông nền để mắt không lạc dòng. 4×4 và 5×5 có hơn
 * 15 giai đoạn nên ở màn rộng (`columns`) danh sách chảy thành hai cột.
 * Lời giải không có chú thích thì hiện nguyên văn một khối.
 */
export function SolutionSteps({
  text,
  ariaLabel,
  inset = false,
  columns = false,
  className,
}: {
  text: string;
  ariaLabel: string;
  /** Đặt trong khối nền surface-2: hàng xen kẽ dùng nền surface để vẫn tách được. */
  inset?: boolean;
  /** Màn rộng chia hai cột (danh sách dài ở vùng rộng). */
  columns?: boolean;
  className?: string;
}) {
  const steps = parseSolutionSteps(text);
  if (!steps.length)
    return <p className={cn("m-0 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-ink", className)}>{text}</p>;
  return (
    <ol aria-label={ariaLabel} className={cn("m-0 list-none p-0", columns && "lg:columns-2 lg:gap-x-4", className)}>
      {steps.map((step, index) => (
        <li
          key={index}
          className={cn(
            "grid break-inside-avoid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-x-3 rounded-panel px-2.5 py-1.5",
            inset ? "odd:bg-surface" : "odd:bg-surface-2"
          )}
        >
          <span className="break-words text-xs font-semibold capitalize leading-relaxed text-muted">{step.label ?? ""}</span>
          <span className="break-words font-mono text-sm leading-relaxed text-ink">{step.moves}</span>
        </li>
      ))}
    </ol>
  );
}
