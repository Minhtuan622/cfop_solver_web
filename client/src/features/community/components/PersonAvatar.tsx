import { cn } from "@/lib/utils";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (first + last).toUpperCase();
}

const sizes = {
  xs: "size-7 text-[11px]",
  sm: "size-10 text-sm",
  md: "size-12 text-base",
  lg: "size-20 text-2xl sm:size-24 sm:text-3xl",
} as const;

export function PersonAvatar({
  name,
  url,
  size = "sm",
  className,
}: {
  name: string;
  url: string | null | undefined;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 font-semibold text-ink", sizes[size], className)}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initialsOf(name)}
    </span>
  );
}
