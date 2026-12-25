import { useMemo } from "react";
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import type { Worn } from "@/lib/wardrobe";
import { MASCOT_VIEW_BOX, mascotSvg } from "./mascotSvg";

export function MascotArt({ animal, size, sleeping, worn, className }: { animal: MascotAnimal; size: MascotSize; sleeping: boolean; worn?: Worn; className?: string }) {
  // Chuỗi SVG dựng hoàn toàn từ hằng số trong `mascotSvg` và `wardrobeSvg`.
  const markup = useMemo(() => ({ __html: mascotSvg(animal, size, sleeping, worn) }), [animal, size, sleeping, worn]);
  return (
    <svg viewBox={MASCOT_VIEW_BOX} className={className} aria-hidden="true" data-mascot={`${animal}-${size}${sleeping ? "-sleep" : ""}`} dangerouslySetInnerHTML={markup} />
  );
}
