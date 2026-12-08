import type { ComponentType, ReactNode } from "react";
import { Link } from "wouter";
import { ArrowUpRight } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;

type Target =
  | { href: string; external?: boolean; onClick?: never }
  | { onClick: () => void; href?: never; external?: never }
  | { href?: never; onClick?: never; external?: never };

// Ô nền giấy cho trang thông tin: cả ô là một nút bấm khi có href hoặc onClick.
export function InfoTile({
  icon: Icon,
  title,
  body,
  className,
  headingLevel = 3,
  ...target
}: {
  icon: IconComponent;
  title: ReactNode;
  body?: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
} & Target) {
  const Heading = target.onClick ? "span" : headingLevel === 2 ? "h2" : "h3";
  const interactive = Boolean(target.href || target.onClick);
  const classes = cn(
    "group relative flex min-w-0 flex-row items-start gap-4 rounded-card bg-surface p-5 text-left text-ink sm:min-h-40 sm:flex-col sm:justify-between sm:gap-6 sm:p-6 short:!min-h-0 short:gap-3 short:p-4",
    interactive && "transition-colors duration-200 hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20",
    className
  );
  const content = (
    <>
      <Icon className="size-6 shrink-0 text-muted transition-colors group-hover:text-ink" aria-hidden="true" />
      {interactive ? (
        <ArrowUpRight
          className="absolute right-5 top-5 size-5 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:right-6 sm:top-6 short:right-4 short:top-4"
          aria-hidden="true"
        />
      ) : null}
      <span className={cn("flex min-w-0 flex-col gap-1", interactive && "pr-7 sm:pr-0")}>
        <Heading className="m-0 block font-display text-lg font-bold leading-tight tracking-tight sm:text-xl">{title}</Heading>
        {body ? <span className="text-sm leading-relaxed text-muted">{body}</span> : null}
      </span>
    </>
  );
  if (target.href && target.external) {
    return (
      <a href={target.href} target="_blank" rel="noopener noreferrer" className={classes}>
        {content}
      </a>
    );
  }
  if (target.href) {
    return (
      <Link href={target.href} className={classes}>
        {content}
      </Link>
    );
  }
  if (target.onClick) {
    return (
      <button type="button" onClick={target.onClick} className={classes}>
        {content}
      </button>
    );
  }
  return <div className={classes}>{content}</div>;
}
