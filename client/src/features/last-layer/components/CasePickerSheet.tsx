import { Button } from "@/components/ui/Button";
import { Check, Dices } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CfopCatalogCase } from "@/features/cfop/lib/cfopCatalog";
import { caseStudyKey } from "@/lib/caseStudy";
import { CaseDiagramImage } from "./CaseDiagramImage";

/** Mọi trường hợp của một bộ, bấm một ô là luyện luôn: không phải qua danh mục và bộ lọc. */
export function CasePickerSheet({
  open,
  setLabel,
  cases,
  masteredKeys,
  onPick,
  onClose,
}: {
  open: boolean;
  setLabel: string;
  cases: readonly CfopCatalogCase[];
  masteredKeys: Set<string>;
  onPick: (catalogCase: CfopCatalogCase) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet open={open} onOpenChange={next => !next && onClose()} title={t("study.picker.title", { set: setLabel })} className="sm:max-w-3xl">
      <Button
        type="button"
        variant="primary"
        size="md"
        className="mb-3 w-full"
        icon={<Dices aria-hidden="true" />}
        onClick={() => onPick(cases[Math.floor(Math.random() * cases.length)]!)}
      >
        {t("study.picker.random")}
      </Button>
      <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-6">
        {cases.map(item => {
          const mastered = masteredKeys.has(caseStudyKey(item));
          return (
            <li key={item.id}>
              <button
                type="button"
                className="relative flex h-full w-full flex-col items-center gap-1 rounded-panel bg-surface-2 px-1.5 py-2 text-center transition hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20"
                onClick={() => onPick(item)}
              >
                {mastered ? <Check aria-label={t("study.mastered")} className="absolute right-1.5 top-1.5 text-success" /> : null}
                <span className="block w-full max-w-20" aria-hidden="true">
                  <CaseDiagramImage lane="cfop" state={`cfop:${item.id}`} facelets={item.state} caseId={item.id} family={item.family} label={item.name ?? item.id} />
                </span>
                <span className="text-xs font-semibold text-ink">{item.name ?? item.id}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
