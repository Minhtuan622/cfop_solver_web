import { parseSolutionSteps } from "@/lib/solutionSteps";
import { cn } from "@/lib/utils";

/**
 * Lời giải theo từng giai đoạn: mỗi giai đoạn một khối riêng, tên giai đoạn ở trên, các nước đi ở dưới.
 * Lời giải không có chú thích thì hiện nguyên văn một khối.
 */
export function SolutionSteps({
  text,
  ariaLabel,
  stepClassName = "bg-surface-2",
  className,
}: {
  text: string;
  ariaLabel: string;
  /** Màu nền của từng khối, chọn khác màu nền chứa nó để vẫn tách được. */
  stepClassName?: string;
  className?: string;
}) {
  const steps = parseSolutionSteps(text);
  if (!steps.length)
    return <p className={cn("m-0 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-ink", className)}>{text}</p>;
  return (
    <ol aria-label={ariaLabel} className={cn("m-0 flex list-none flex-col gap-1.5 p-0", className)}>
      {steps.map((step, index) => (
        <li key={index} className={cn("flex flex-col gap-0.5 rounded-panel px-3 py-2", stepClassName)}>
          {step.label ? (
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{step.label}</span>
          ) : null}
          {step.moves ? <span className="break-words font-mono text-sm leading-relaxed text-ink">{step.moves}</span> : null}
        </li>
      ))}
    </ol>
  );
}
