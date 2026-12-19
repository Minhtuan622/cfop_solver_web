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
  online = false,
}: {
  name: string;
  url: string | null | undefined;
  size?: keyof typeof sizes;
  className?: string;
  /** Chấm xanh ở góc: người này đang hoạt động. Chữ báo cho trình đọc màn hình do nơi dùng tự ghi. */
  online?: boolean;
}) {
  const avatar = (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 font-semibold text-ink", sizes[size], className)}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initialsOf(name)}
    </span>
  );
  if (!online) return avatar;
  return (
    <span className="relative inline-flex shrink-0" aria-hidden="true">
      {avatar}
      <span className="absolute -bottom-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full bg-surface">
        <span className="size-2.5 rounded-full bg-success" />
      </span>
    </span>
  );
}
