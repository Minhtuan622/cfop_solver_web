import type { ComponentType, ReactNode } from "react";
import { Link } from "wouter";
import { ArrowUpRight } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export type TileColor = "red" | "orange" | "green" | "blue" | "yellow" | "white" | "plain";

export const TILE_COLOR: Record<TileColor, string> = {
  red: "bg-tile-red text-on-tile",
  orange: "bg-tile-orange text-on-tile-light",
  green: "bg-tile-green text-on-tile",
  blue: "bg-tile-blue text-on-tile",
  yellow: "bg-tile-yellow text-on-tile-light",
  white: "bg-tile-white text-on-tile-light",
  plain: "bg-surface text-ink",
};

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;

type Target =
  | { href: string; external?: boolean; onClick?: never }
  | { onClick: () => void; href?: never; external?: never }
  | { href?: never; onClick?: never; external?: never };

// Ô màu cho trang thông tin: cả ô là một nút bấm khi có href hoặc onClick.
export function InfoTile({
  icon: Icon,
  title,
  body,
  color,
  className,
  headingLevel = 3,
  ...target
}: {
  icon: IconComponent;
  title: ReactNode;
  body?: ReactNode;
  color: TileColor;
  className?: string;
  headingLevel?: 2 | 3;
} & Target) {
  const Heading = target.onClick ? "span" : headingLevel === 2 ? "h2" : "h3";
  const interactive = Boolean(target.href || target.onClick);
  const classes = cn(
    "group relative flex min-w-0 flex-row items-start gap-4 rounded-card p-5 text-left sm:min-h-44 sm:flex-col sm:justify-between sm:gap-6 sm:p-6 short:!min-h-0 short:gap-3 short:p-4",
    TILE_COLOR[color],
    interactive && "transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-ink/30",
    className
  );
  const content = (
    <>
      <Icon className="size-7 shrink-0 sm:size-8" aria-hidden="true" />
      {interactive ? (
        <ArrowUpRight
          className="absolute right-5 top-5 size-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:right-6 sm:top-6 short:right-4 short:top-4"
          aria-hidden="true"
        />
      ) : null}
      <span className={cn("flex min-w-0 flex-col gap-1", interactive && "pr-7 sm:pr-0")}>
        <Heading className="m-0 block font-display text-xl font-bold leading-tight tracking-tight sm:text-2xl">{title}</Heading>
        {body ? <span className="text-sm leading-relaxed">{body}</span> : null}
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
