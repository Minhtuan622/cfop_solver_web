import { useMemo } from "react";
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import { MASCOT_VIEW_BOX, mascotSvg } from "./mascotSvg";

export function MascotArt({ animal, size, sleeping, className }: { animal: MascotAnimal; size: MascotSize; sleeping: boolean; className?: string }) {
  // Chuỗi SVG dựng hoàn toàn từ hằng số trong `mascotSvg`.
  const markup = useMemo(() => ({ __html: mascotSvg(animal, size, sleeping) }), [animal, size, sleeping]);
  return (
    <svg viewBox={MASCOT_VIEW_BOX} className={className} aria-hidden="true" data-mascot={`${animal}-${size}${sleeping ? "-sleep" : ""}`} dangerouslySetInnerHTML={markup} />
  );
}
