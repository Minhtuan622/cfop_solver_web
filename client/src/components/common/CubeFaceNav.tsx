import { Link } from "wouter";
import type { NavIcon } from "@/components/nav/navDestinations";
import { cn } from "@/lib/utils";

export type CubeFaceTone = "red" | "orange" | "green" | "blue" | "yellow" | "white";

export type CubeFaceTile = {
  href: string;
  title: string;
  detail?: string;
  tone: CubeFaceTone;
  icon: NavIcon;
};

const TONE: Record<CubeFaceTone, string> = {
  red: "bg-tile-red text-on-tile",
  orange: "bg-tile-orange text-on-tile-light",
  green: "bg-tile-green text-on-tile",
  blue: "bg-tile-blue text-on-tile",
  yellow: "bg-tile-yellow text-on-tile-light",
  white: "bg-tile-white text-on-tile-light",
};

/**
 * Một mặt khối làm menu: mỗi sticker là một chỗ để đi, ô "việc nên làm tiếp" nổi màu cam.
 * `size` 3 là mặt 3×3 (ô giữa ở vị trí 4); 4 là mặt 4×4 cho màn đủ rộng (ô nổi ở vị trí 5).
 */
export function CubeFaceNav({
  tiles,
  label,
  className,
  size = 3,
}: {
  tiles: readonly CubeFaceTile[];
  label: string;
  className?: string;
  size?: 3 | 4;
}) {
  const big = size === 4;
  const centerIndex = big ? 5 : 4;
  return (
    <nav aria-label={label} className={cn("cfop-cube-tiles @container aspect-square w-full", className)}>
      <ul
        className={cn(
          "m-0 grid h-full list-none p-0",
          big
            ? "grid-cols-4 grid-rows-4 gap-1.5 sm:gap-2.5 lg:gap-3 short:!gap-1.5"
            : "grid-cols-3 grid-rows-3 gap-2 sm:gap-3 lg:gap-3.5 short:!gap-2"
        )}
      >
        {tiles.map((tile, index) => {
          const TileIcon = tile.icon;
          const center = index === centerIndex;
          return (
            <li key={tile.href + index} className="min-h-0 min-w-0">
              <Link
                href={tile.href}
                className={cn(
                  "group flex h-full flex-col justify-between overflow-hidden transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1 motion-reduce:transition-none short:!rounded-[min(var(--radius-2xl),7cqw)] short:!tile-pad-short @max-[15rem]:!p-1.5",
                  big ? "rounded-[min(var(--radius-2xl),6cqw)] tile-pad-big sm:rounded-[1.5rem] sm:p-4 sm:@max-[40rem]:!p-2.5" : "rounded-[min(1.25rem,7cqw)] tile-pad-side sm:rounded-[1.75rem] sm:p-5",
                  TONE[tile.tone]
                )}
              >
                {/* Kiểu Blueprint dùng phông đơn cách rộng: ô nhỏ thì nhường chỗ cho tên, không vẽ hình. */}
                <TileIcon aria-hidden="true" className={cn("min-h-0 shrink opacity-80 short:!text-base @max-[20rem]:[html[data-style=blueprint]_&]:hidden", big ? "text-[min(1rem,5cqw)] sm:text-[min(1.25rem,4cqw)]" : "text-[min(1.125rem,7cqw)] sm:text-[min(1.5rem,5cqw)]")} />
                <span className="min-w-0 shrink-0">
                  <span
                    className={cn(
                      // Mặt khối nhỏ (điện thoại ngang hẹp, hay phóng chữ to): cỡ chữ theo bề rộng ô để tên hành động không bị cắt.
                      "block font-display font-bold leading-tight tracking-tight short:!text-[min(0.875rem,max(11px,5.4cqw))] @max-[15rem]:!text-[12px]",
                      big
                        ? "text-[min(0.8125rem,max(12px,3.6cqw))] sm:text-[min(1.125rem,3.4cqw)] lg:text-[min(1.25rem,3.4cqw)] sm:@max-[34rem]:!text-[min(1rem,3.6cqw)]"
                        : center
                          ? "text-[min(1.125rem,5.6cqw)] sm:text-[min(1.5rem,4.8cqw)] lg:text-[min(1.875rem,5cqw)]"
                          : "text-[min(1rem,5cqw)] sm:text-[min(1.25rem,4cqw)] lg:text-[min(1.5rem,4.2cqw)]"
                    )}
                  >
                    {tile.title}
                  </span>
                  {tile.detail ? (
                    <span
                      className={cn(
                        // Mặt khối hẹp (máy tính bảng ngang) thì ô không đủ cao cho dòng phụ.
                        "mt-1 text-[min(0.75rem,3.4cqw)] font-semibold sm:line-clamp-2 sm:text-[min(0.875rem,2.8cqw)] short:!hidden @max-[34rem]:!hidden",
                        center && !big ? "line-clamp-2 max-sm:hidden" : "hidden"
                      )}
                    >
                      {tile.detail}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
