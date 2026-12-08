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

/** Một mặt khối 3×3 làm menu: mỗi sticker là một chỗ để đi, ô giữa là việc nên làm tiếp. */
export function CubeFaceNav({ tiles, label, className }: { tiles: readonly CubeFaceTile[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("aspect-square w-full", className)}>
      <ul className="m-0 grid h-full list-none grid-cols-3 grid-rows-3 gap-2 p-0 sm:gap-3 lg:gap-3.5 short:!gap-2">
        {tiles.map((tile, index) => {
          const TileIcon = tile.icon;
          const center = index === 4;
          return (
            <li key={tile.href + index} className="min-h-0 min-w-0">
              <Link
                href={tile.href}
                className={cn(
                  "group flex h-full flex-col justify-between overflow-hidden rounded-[1.25rem] p-3 transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1 sm:rounded-[1.75rem] sm:p-5 motion-reduce:transition-none short:!rounded-2xl short:!p-2.5",
                  TONE[tile.tone]
                )}
              >
                <TileIcon aria-hidden="true" className="text-lg opacity-80 sm:text-2xl short:!text-base" />
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block font-display font-bold leading-[1.05] tracking-tight short:!text-sm",
                      center ? "text-lg sm:text-2xl lg:text-3xl" : "text-base sm:text-xl lg:text-2xl"
                    )}
                  >
                    {tile.title}
                  </span>
                  {tile.detail ? (
                    <span className={cn("mt-1 text-xs font-semibold sm:block sm:truncate sm:text-sm short:!hidden", center ? "line-clamp-2" : "hidden")}>{tile.detail}</span>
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
