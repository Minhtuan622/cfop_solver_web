import { LazyPuzzle3DCanvas } from "@/components/common/LazyPuzzle3DCanvas";
import { useLanguage } from "@/contexts/LanguageContext";
import { invertAlgorithm } from "@/lib/fastCube";
import { cn } from "@/lib/utils";

/** Khối 3D đang ở đúng trường hợp mà công thức này giải. */
export function Case3DPreview({ algorithm, className }: { algorithm: string; className?: string }) {
  const { t, language } = useLanguage();
  return (
    <div className={cn("relative h-64 w-full overflow-hidden rounded-xl max-sm:h-40 short:h-44", className)}>
      <LazyPuzzle3DCanvas
        fallback={
          <div className="flex h-64 items-center justify-center text-sm text-muted max-sm:h-40 short:h-44">
            {t("twoByTwo.loading3d")}
          </div>
        }
        eventId="333"
        puzzle="3x3x3"
        scramble={invertAlgorithm(algorithm)}
        language={language}
        only3d
      />
    </div>
  );
}
